#!/usr/bin/env bash
# One-time in-place upgrade of the pgdata volume from Postgres 16 to 18.
# Run before deploying the Postgres 18 compose file.
set -euo pipefail

VPS="${VPS:-root@89.47.201.46}"
REMOTE_DIR="${REMOTE_DIR:-/opt/gymlab}"

SSH_OPTS=(-o ControlMaster=auto -o ControlPath=/tmp/gymlab-deploy-%C -o ControlPersist=60)
remote() { ssh "${SSH_OPTS[@]}" "$VPS" "$@"; }

remote "bash -s -- '$REMOTE_DIR'" <<'EOF'
set -euo pipefail
DIR=$1
cd "$DIR"

CONTAINER=$(docker compose ps -a -q postgres | head -n1)
[ -n "$CONTAINER" ] || { echo "Postgres container not found." >&2; exit 1; }
VOLUME=$(docker inspect -f '{{range .Mounts}}{{if and .Name (or (eq .Destination "/var/lib/postgresql/data") (eq .Destination "/var/lib/postgresql"))}}{{.Name}}{{end}}{{end}}' "$CONTAINER")
[ -n "$VOLUME" ] || { echo "Could not find the Postgres data volume." >&2; exit 1; }

OLD_VERSION=$(docker run --rm --entrypoint cat -v "$VOLUME":/data:ro postgres:16-alpine /data/PG_VERSION 2>/dev/null || true)
[ "$OLD_VERSION" = "16" ] || {
    echo "Expected Postgres 16 data at the volume root, found '${OLD_VERSION:-nothing}'." >&2
    echo "This script only handles the initial 16 -> 18 upgrade." >&2
    exit 1
}

get_env() { grep "^$1=" .env | cut -d= -f2- || true; }
POSTGRES_USER=$(get_env POSTGRES_USER)
POSTGRES_DB=$(get_env POSTGRES_DB)
POSTGRES_PASSWORD=$(get_env POSTGRES_PASSWORD)
[ -n "$POSTGRES_USER" ] || { echo "POSTGRES_USER is missing from .env." >&2; exit 1; }

# A failed upgrade leaves a lock and a partial 18 directory; the 16 data is still at the root.
docker run --rm -v "$VOLUME":/var/lib/postgresql postgres:16-alpine sh -c '
    if [ -f /var/lib/postgresql/18/upgrade_in_progress.lock ]; then
        echo "Clearing incomplete Postgres 18 upgrade..."
        rm -rf /var/lib/postgresql/18
    fi
'

echo "Stopping the stack..."
docker compose stop landing coach trainee media-worker postgres

BACKUP_DIR="$PWD/backups"
mkdir -p "$BACKUP_DIR"
BACKUP="pgdata-16-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
echo "Backing up $VOLUME to $BACKUP_DIR/$BACKUP ..."
docker run --rm \
    -v "$VOLUME":/data:ro \
    -v "$BACKUP_DIR":/backup \
    postgres:16-alpine \
    tar -czf "/backup/$BACKUP" -C /data .
[ -s "$BACKUP_DIR/$BACKUP" ] || { echo "Backup failed." >&2; exit 1; }
trap 'echo "Upgrade failed; volume backup: $BACKUP_DIR/$BACKUP" >&2' ERR

echo "Upgrading Postgres 16 -> 18 ..."
docker run --rm --user 0:0 \
    -v "$VOLUME":/var/lib/postgresql \
    -e PGAUTO_ONESHOT=yes \
    -e POSTGRES_USER="$POSTGRES_USER" \
    -e POSTGRES_DB="$POSTGRES_DB" \
    -e POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
    pgautoupgrade/pgautoupgrade:18-alpine

NEW_VERSION=$(docker run --rm --entrypoint cat -v "$VOLUME":/var/lib/postgresql:ro postgres:18-alpine /var/lib/postgresql/18/docker/PG_VERSION)
[ "$NEW_VERSION" = "18" ] || { echo "Expected Postgres 18 data, found '$NEW_VERSION'." >&2; exit 1; }

cat <<MSG

Upgrade complete.
Backup: $BACKUP_DIR/$BACKUP

Next: run scripts/vps-deploy.sh to deploy the Postgres 18 compose and start the stack.

To roll back instead:
  docker run --rm -v "$VOLUME":/data -v "$BACKUP_DIR":/backup postgres:16-alpine \\
      sh -c 'find /data -mindepth 1 -delete && tar -xzf /backup/$BACKUP -C /data'
  then deploy the previous compose (Postgres 16, pgdata mounted at /var/lib/postgresql/data).
MSG
EOF
