#!/usr/bin/env bash
# One-command load test: capped stack -> seed -> k6 -> resource samples.
#
#   PROFILE=smoke tools/loadtest/run.sh     # sanity check
#   PROFILE=baseline tools/loadtest/run.sh  # latency at rest
#   PROFILE=stress tools/loadtest/run.sh    # the ramp
#
# Assumes .env is filled in, Docker is running and nothing else holds the
# 5173-5175 ports (stop `vp dev` first).
set -euo pipefail
cd "$(dirname "$0")/../.."

PROFILE="${PROFILE:-smoke}"
K6_IMAGE="${K6_IMAGE:-grafana/k6:latest}"
COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.build.yml -f tools/loadtest/compose.limits.yml)
SERVICES=(postgres garage garage-init media-worker landing coach trainee)
RESULTS="tools/loadtest/results"
mkdir -p "$RESULTS"

echo "==> 1/5 starting the stack inside 1 vCPU / 2 GB"
"${COMPOSE[@]}" up -d --build "${SERVICES[@]}"

echo "==> 2/5 waiting for the three apps"
for port in 5173 5174 5175; do
    for _ in $(seq 1 90); do
        if curl -fsS "http://localhost:${port}/api/health" >/dev/null 2>&1; then
            break
        fi
        sleep 2
    done
    if ! curl -fsS "http://localhost:${port}/api/health" >/dev/null; then
        echo "app on port ${port} did not become healthy" >&2
        "${COMPOSE[@]}" logs --tail 50 >&2
        exit 1
    fi
done

echo "==> 3/5 seeding reference, demo and load-test data"
node --env-file-if-exists=.env packages/db/src/seed.ts
node --env-file-if-exists=.env packages/db/src/seed-dev.ts
node --env-file-if-exists=.env packages/db/src/seed-loadtest.ts

echo "==> 4/5 running k6 (PROFILE=${PROFILE})"
CONTAINER_IDS=$("${COMPOSE[@]}" ps -q)
(
    while true; do
        docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' ${CONTAINER_IDS}
        sleep 2
    done
) >"${RESULTS}/docker-stats.csv" 2>/dev/null &
STATS_PID=$!
trap 'kill "${STATS_PID}" 2>/dev/null || true' EXIT

docker run --rm -i --network host \
    -v "${PWD}/tools/loadtest:/loadtest" \
    -e PROFILE="${PROFILE}" \
    "${K6_IMAGE}" run /loadtest/k6/mixed.js | tee "${RESULTS}/k6-summary.txt"

kill "${STATS_PID}" 2>/dev/null || true
wait "${STATS_PID}" 2>/dev/null || true
trap - EXIT

echo "==> 5/5 done"
echo "k6 summary:        ${RESULTS}/k6-summary.txt"
echo "resource samples:  ${RESULTS}/docker-stats.csv"
echo "reset the data:    ${COMPOSE[*]} down -v"
