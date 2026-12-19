#!/bin/sh
# Landing container entrypoint: apply pending migrations, then start the app.
# Set RUN_MIGRATIONS=false to boot without touching the schema.
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    echo "[entrypoint] applying database migrations"
    node db/src/migrate.ts
fi

exec "$@"
