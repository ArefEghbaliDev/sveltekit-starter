# Deployment

Single-VPS stack for `gymlab.ir`:

| Service     | Public origin             |
| ----------- | ------------------------- |
| `landing`   | `https://gymlab.ir`       |
| `coach`     | `https://coach.gymlab.ir` |
| `trainee`   | `https://app.gymlab.ir`   |
| `garage` S3 | `https://s3.gymlab.ir`    |
| `postgres`  | private (loopback only)   |

Caddy terminates TLS and proxies to the app containers. Postgres and Garage are
not reachable from the internet.

## Requirements

- A VPS with Docker and the Compose plugin.
- At least 2 vCPU / 4 GB RAM (FFmpeg transcoding is the heavy part).
- DNS A records for `gymlab.ir`, `coach.gymlab.ir`, `app.gymlab.ir`, and
  `s3.gymlab.ir` pointing at the VPS IP. If Cloudflare proxying is enabled, keep
  it DNS-only until Caddy finishes issuing certificates.
- Ports `22`, `80`, and `443` open; no other public ports.
- Outbound HTTPS to Docker Hub so the VPS can pull `postgres`, `caddy`, and
  `garage`. App images are loaded from your machine, so the VPS never builds
  anything and never needs GitHub access.

## Images

The five app images are built on your machine and loaded onto the VPS:

| Image                  | Source                         |
| ---------------------- | ------------------------------ |
| `fitness-landing`      | `apps/landing-page/Dockerfile` |
| `fitness-coach`        | `apps/coach/Dockerfile`        |
| `fitness-trainee`      | `apps/trainee/Dockerfile`      |
| `fitness-media-worker` | `apps/media-worker/Dockerfile` |
| `fitness-garage-init`  | `infra/garage/init/Dockerfile` |

They are tagged `fitness-<name>:${IMAGE_TAG}`; `postgres`, `caddy`, and `garage`
come straight from Docker Hub.

```bash
# build locally
docker compose -f docker-compose.yml -f docker-compose.build.yml build
```

`scripts/deploy-local.sh` does this, ships the images over SSH, and rolls the
stack (see Updates).

## First deploy

1. Install Docker and open the firewall:

    ```bash
    sudo apt update && sudo apt install -y ca-certificates curl git
    curl -fsSL https://get.docker.com | sudo sh
    sudo usermod -aG docker "$USER"   # log out and back in

    sudo ufw allow 22/tcp
    sudo ufw allow 80/tcp
    sudo ufw allow 443/tcp
    sudo ufw allow 443/udp   # optional HTTP/3
    sudo ufw enable
    ```

2. Clone the repository and create the production env file:

    ```bash
    sudo mkdir -p /opt/fitness && sudo chown "$USER:$USER" /opt/fitness
    git clone <repo-url> /opt/fitness
    cd /opt/fitness
    cp .env.example .env
    nano .env
    chmod 600 .env
    ```

    Required values:

    - `IMAGE_TAG=local-<short>` (any tag; `scripts/deploy-local.sh` rewrites it)
    - `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`
    - `DATABASE_URL` (must point at `postgres:5432` and use the same password)
    - `AUTH_URL=https://gymlab.ir`
    - `COACH_APP_URL=https://coach.gymlab.ir`
    - `TRAINEE_APP_URL=https://app.gymlab.ir`
    - `COOKIE_DOMAIN=.gymlab.ir`
    - `BETTER_AUTH_SECRET` (`openssl rand -base64 32`)
    - `GARAGE_RPC_SECRET`, `GARAGE_ADMIN_TOKEN`, `GARAGE_METRICS_TOKEN` (`openssl rand -hex 32`)
    - `GARAGE_ACCESS_KEY_ID` and `GARAGE_SECRET_ACCESS_KEY`
    - `GARAGE_CORS_ORIGINS=https://coach.gymlab.ir,https://app.gymlab.ir`
    - `GARAGE_S3_PUBLIC_ENDPOINT=s3.gymlab.ir`
    - `GARAGE_S3_PUBLIC_USE_SSL=true`

    Use a URL-safe database password (letters and digits, or URL-encode it).
    Garage access keys must be valid: `GARAGE_ACCESS_KEY_ID` is `GK` plus 24 hex
    characters (`echo "GK$(openssl rand -hex 12)"`), and
    `GARAGE_SECRET_ACCESS_KEY` is 64 hex characters (`openssl rand -hex 32`).

    If you use different domains, update the URLs above and the four site blocks
    in `infra/caddy/Caddyfile`; they must still be subdomains of `COOKIE_DOMAIN`.

3. Start the stack from your machine. This builds the app images, ships them
   over SSH, and rolls the VPS. The landing container applies pending migrations
   before it starts serving, and coach/trainee wait until landing is healthy:

    ```bash
    VPS_HOST=root@<vps-ip> scripts/deploy-local.sh
    ```

4. Seed the initial categories and subscription plans (first deploy only; the
   seed upserts prices, so it is never run automatically):

    ```bash
    ssh root@<vps-ip> 'cd /opt/fitness && docker compose run --rm landing node db/src/seed.ts'
    ```

5. Verify:

    ```bash
    curl -I https://gymlab.ir
    curl -I https://coach.gymlab.ir
    curl -I https://app.gymlab.ir
    ```

6. Signup OTPs are currently printed to the landing logs:

    ```bash
    docker compose logs -f landing | grep "OTP FOR"
    ```

## How auth flows

- All login/signup/auth API calls go to `https://gymlab.ir`.
- The session cookie is set for `.gymlab.ir`, so the coach and trainee
  subdomains can read it.
- `AUTH_URL` must be HTTPS in production; otherwise Better Auth uses non-secure
  cookie names and the session will not be shared.
- After login, `gymlab.ir/` redirects to the coach or trainee app based on the
  user's role.
- `ORIGIN` is each app's own public origin and is used by adapter-node for CSRF
  checks. Never point it at the landing app.

## Updates

From your machine, with the repo checked out and `.env` present:

```bash
VPS_HOST=root@<vps-ip> scripts/deploy-local.sh
# or pick the tag explicitly
VPS_HOST=root@<vps-ip> scripts/deploy-local.sh local-20261128
```

The tag defaults to `local-<short-sha>`. The script:

1. builds the five app images tagged `local-<short-sha>`,
2. rsyncs `docker-compose*.yml`, `infra/caddy/Caddyfile`, and
   `infra/garage/garage.toml` to `$REMOTE_DIR` (default `/opt/fitness`),
3. streams `docker save | gzip` into `ssh … docker load`,
4. sets `IMAGE_TAG` in the VPS `.env`,
5. runs `docker compose up -d`, prunes dangling images, and prints
   `docker compose ps`.

Landing applies migrations on boot, then coach and trainee restart. `.env` is
never copied; the VPS keeps its own secrets, so new required variables must be
added there by hand.

If a release fails, rerun the script with the previous tag. Old `local-*` images
stay on the VPS (only dangling layers are pruned), so a rollback is just a tag
swap:

```bash
ssh root@<vps-ip> 'cd /opt/fitness && sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=local-<previous>/" .env && docker compose up -d'
```

Builds target `linux/amd64`, so building from an ARM machine still produces
images the VPS can run.

## Backups

Database:

```bash
mkdir -p /root/backups
docker compose exec -T postgres pg_dump -U fitness fitness \
  | gzip > /root/backups/fitness-$(date +%F).sql.gz
```

Garage (stop it briefly so the SQLite metadata and data are consistent):

```bash
docker compose stop garage
docker run --rm -v fitness_garage-data:/data -v /root/backups:/backup alpine \
  tar czf /backup/garage-data-$(date +%F).tar.gz -C /data .
docker run --rm -v fitness_garage-meta:/data -v /root/backups:/backup alpine \
  tar czf /backup/garage-meta-$(date +%F).tar.gz -C /data .
docker compose start garage
```

Replace `fitness_` with the actual Compose project name if the directory is
renamed. Check with `docker volume ls`.

## Operational notes

- Keep `.env` private; it contains the database password, auth secret, and
  Garage keys.
- Postgres and Garage are published only on `127.0.0.1`.
- The landing container applies pending migrations on every boot, before the
  server starts. `RUN_MIGRATIONS=false` in `.env` boots it without touching the
  schema. Seed data is never applied automatically.
- Uploaded videos are stored in the `garage-data` volume. Originals expire after
  one day; transcoded videos remain until deleted.
- Avatar and thumbnail uploads go through the Node servers, so coach sets
  `BODY_SIZE_LIMIT=10M` and trainee sets `BODY_SIZE_LIMIT=12M` (plan-request
  audio uploads reach 10 MB).
- The stack is single-instance. Do not scale the app containers horizontally
  without replacing the `LISTEN/NOTIFY` media-worker queue with a shared queue.
- There is no SMS provider yet. Production signup OTPs are only in the landing
  container logs.
- There is no automated backup. Add the commands above to cron.

## Troubleshooting

- **Certificate errors:** check DNS, ports 80/443, and
  `docker compose logs caddy`. Cloudflare proxying should be off during the first
  certificate issuance.
- **Login succeeds but coach/trainee says unauthenticated:** confirm
  `AUTH_URL=https://gymlab.ir`, `COOKIE_DOMAIN=.gymlab.ir`, and that the browser
  has the `__Secure-better-auth.session_token` cookie for `.gymlab.ir`.
- **Cross-site POST forbidden:** confirm each app's `ORIGIN` matches its own
  public URL and Caddy preserves the original `Host`.
- **Videos fail to upload/play:** confirm `s3.gymlab.ir` resolves, Garage's CORS
  origins match the app origins exactly, and `GARAGE_S3_PUBLIC_ENDPOINT` is set.
- **Database connection refused:** confirm `DATABASE_URL` uses `postgres:5432`
  from inside Compose, not `localhost`.
- **Landing restarts or never becomes healthy after an update:** the boot-time
  migration failed. Check `docker compose logs landing`, fix the SQL, and retry.
  To bring the old schema up first, set `RUN_MIGRATIONS=false`, run
  `docker compose up -d landing`, then migrate by hand with
  `docker compose run --rm landing node db/src/migrate.ts`.
- **`pull access denied for fitness-landing`:** the app image is not on the VPS
  under that tag. Check that `IMAGE_TAG` in the VPS `.env` matches a tag in
  `docker images`, or rerun `scripts/deploy-local.sh`.
- **Docker Hub unreachable from the VPS:** the third-party images
  (`postgres`, `caddy`, `garage`) are pulled from Docker Hub. Pull them on a
  machine that has access and transfer them with `docker save` / `docker load`.
