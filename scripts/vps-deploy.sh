#!/usr/bin/env bash
set -euo pipefail

VPS="${VPS:-root@89.47.201.46}"
REMOTE_DIR="/opt/gymlab"
APPS=(landing coach trainee)

step=0
total=6
step_msg() {
    step=$((step + 1))
    printf '\n[%d/%d] %s\n' "$step" "$total" "$*" >&2
}

usage() {
    echo "Usage: $0 [tag]      build and deploy (default tag: git describe)" >&2
    echo "       $0 --rollback switch the VPS back to the previous release" >&2
    exit 1
}

MODE=deploy
TAG_ARG=""
case "${1:-}" in
    --rollback) MODE=rollback ;;
    -h | --help) usage ;;
    -*) usage ;;
    *) TAG_ARG="${1:-}" ;;
esac

SSH_OPTS=(-o ControlMaster=auto -o ControlPath=/tmp/gymlab-deploy-%C -o ControlPersist=60)
remote() { ssh "${SSH_OPTS[@]}" "$VPS" "$@"; }

# Runs on the VPS. Arguments: mode, remote dir, then (deploy only) the three tags.
remote_script() {
    remote "bash -s -- $*" <<'EOF'
set -euo pipefail
MODE=$1 DIR=$2
shift 2
cd "$DIR"

KEYS=(APP_TAG MEDIA_WORKER_TAG GARAGE_INIT_TAG)
get_env() { grep "^$1=" .env | cut -d= -f2- || true; }
set_env() {
    if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >> .env; fi
}
# Recreate the app containers from the images just loaded, even when their tag
# did not change. garage-init is a one-shot (restart: "no"), so it must stay a
# dependency and never be named here: as a target, --wait reports its exit as a
# failed service and the deploy rolls back to the previous release.
up() { docker compose up -d --no-build --force-recreate --wait --wait-timeout 180 landing coach trainee media-worker; }
has_image() { docker image inspect "$1" >/dev/null 2>&1; }

cp .env .env.bak

if [ "$MODE" = deploy ]; then
    new=("$@")
    for i in "${!KEYS[@]}"; do
        k=${KEYS[$i]}
        set_env "PREV_$k" "$(get_env "$k")"
        set_env "$k" "${new[$i]}"
    done
else
    [ -n "$(get_env PREV_APP_TAG)" ] || { echo "No previous release recorded." >&2; exit 1; }
    for app in landing coach trainee; do
        has_image "fitness-$app:$(get_env PREV_APP_TAG)" \
            || { echo "Image fitness-$app:$(get_env PREV_APP_TAG) is missing on the VPS." >&2; exit 1; }
    done
    for k in "${KEYS[@]}"; do
        cur=$(get_env "$k") prev=$(get_env "PREV_$k")
        [ -z "$prev" ] || set_env "$k" "$prev"
        set_env "PREV_$k" "$cur"
    done
fi

echo "Running: $(get_env APP_TAG) (previous: $(get_env PREV_APP_TAG))"

if ! up; then
    echo "Release failed, restoring previous .env" >&2
    cp .env.bak .env
    if [ -n "$(get_env APP_TAG)" ]; then up || true; fi
    exit 1
fi

rm -f .env.bak
docker image prune -f >/dev/null

# Drop superseded releases. Keep the running tag and the PREV_* tag recorded
# for --rollback; everything older (including 'latest') is removed.
cleanup_repo() {
    # $1 repo, $2 current tag, $3 previous tag (kept for --rollback)
    for tag in $(docker images "$1" --format '{{.Tag}}'); do
        case "$tag" in
            "$2" | "$3") ;;
            *) docker rmi "$1:$tag" >/dev/null 2>&1 || true ;;
        esac
    done
}
for app in landing coach trainee; do
    cleanup_repo "fitness-$app" "$(get_env APP_TAG)" "$(get_env PREV_APP_TAG)"
done
cleanup_repo fitness-media-worker "$(get_env MEDIA_WORKER_TAG)" "$(get_env PREV_MEDIA_WORKER_TAG)"
cleanup_repo fitness-garage-init "$(get_env GARAGE_INIT_TAG)" "$(get_env PREV_GARAGE_INIT_TAG)"
docker image prune -f >/dev/null

docker compose ps
EOF
}

# --- rollback ----------------------------------------------------------
if [[ "$MODE" == rollback ]]; then
    step_msg "Rolling back on $VPS"
    remote_script rollback "$REMOTE_DIR"
    echo "Rolled back."
    exit 0
fi

# --- version -----------------------------------------------------------
# step_msg "Checking working tree"
# if [[ -n "$(git status --porcelain)" ]]; then
#     echo "Working tree is dirty, commit or stash first." >&2
#     exit 1
# fi
APP_TAG="${TAG_ARG:-$(git describe --tags --always)}"
MEDIA_WORKER_TAG="$(git log -1 --format=%h -- apps/media-worker)"
GARAGE_INIT_TAG="$(git log -1 --format=%h -- infra/garage/init)"
export APP_TAG MEDIA_WORKER_TAG GARAGE_INIT_TAG

export DOCKER_DEFAULT_PLATFORM=linux/amd64
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.build.yml"

IMAGES=()
SERVICES=("${APPS[@]}")
for app in "${APPS[@]}"; do IMAGES+=("fitness-$app:$APP_TAG"); done

if ! remote "docker image inspect fitness-media-worker:$MEDIA_WORKER_TAG >/dev/null 2>&1"; then
    IMAGES+=("fitness-media-worker:$MEDIA_WORKER_TAG")
    SERVICES+=(media-worker)
fi
if ! remote "docker image inspect fitness-garage-init:$GARAGE_INIT_TAG >/dev/null 2>&1"; then
    IMAGES+=("fitness-garage-init:$GARAGE_INIT_TAG")
    SERVICES+=(garage-init)
fi

# --- build -------------------------------------------------------------
# Always build: a tag is not proof that the local image matches the working
# tree, and shipping a stale image under an existing tag is silent.
step_msg "Building images (app tag: $APP_TAG)"
$COMPOSE build "${SERVICES[@]}"

# --- transfer ----------------------------------------------------------
step_msg "Transferring images to VPS"
docker save "${IMAGES[@]}" | gzip -1 | remote 'gunzip | docker load'

# The VPS runs compose from its own copy in REMOTE_DIR; keep it in sync with
# the repo, or env/image changes in docker-compose.yml never reach it.
scp "${SSH_OPTS[@]}" docker-compose.yml "$VPS:$REMOTE_DIR/docker-compose.yml"

# --- deploy ------------------------------------------------------------
step_msg "Deploying on VPS"
remote_script deploy "$REMOTE_DIR" "$APP_TAG" "$MEDIA_WORKER_TAG" "$GARAGE_INIT_TAG"

step_msg "Done"
echo "Deployed $APP_TAG"
