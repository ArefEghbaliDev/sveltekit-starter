#!/bin/sh
set -eu

export GARAGE_CONFIG_FILE=/etc/garage.toml

# Wait for the daemon and its single-node layout.
until /garage status >/dev/null 2>&1; do
    echo "waiting for garage..."
    sleep 2
done

# Import the media access key once. Fail loudly if the secret differs.
if /garage key info "$GARAGE_ACCESS_KEY_ID" >/dev/null 2>&1; then
    existing=$(/garage key info --secret-key "$GARAGE_ACCESS_KEY_ID")
    if [ "$existing" != "$GARAGE_SECRET_ACCESS_KEY" ]; then
        echo "garage key $GARAGE_ACCESS_KEY_ID exists with a different secret" >&2
        exit 1
    fi
else
    /garage key import --yes -n fitness-media \
        "$GARAGE_ACCESS_KEY_ID" "$GARAGE_SECRET_ACCESS_KEY" >/dev/null
fi

for bucket in "$GARAGE_BUCKET_ORIGINAL" "$GARAGE_BUCKET_READY"; do
    /garage bucket create "$bucket" >/dev/null 2>&1 || true
    /garage bucket allow --read --write --owner "$bucket" \
        --key "$GARAGE_ACCESS_KEY_ID" >/dev/null
done

# Allow the browser to upload directly to the S3 API (presigned POST).
# Origins are app origins, not the storage endpoint.
cors_origins=$(printf '%s' "${GARAGE_CORS_ORIGINS:-http://localhost:5174,http://localhost:5175}" \
    | jq -R 'split(",") | map(select(length > 0))')

# Safety net for abandoned uploads: expire originals after 1 day.
# The worker already deletes originals after a successful transcode.
bucket_id=$(/garage json-api GetBucketInfo \
    "{\"globalAlias\":\"$GARAGE_BUCKET_ORIGINAL\"}" | jq -r '.id')
/garage json-api UpdateBucket \
    "{\"id\":\"$bucket_id\",\"body\":{\"lifecycleRules\":[{\"ID\":\"expire-originals\",\"Status\":\"Enabled\",\"Filter\":{\"Prefix\":\"\"},\"Expiration\":{\"Days\":1}}],\"corsRules\":[{\"AllowedOrigin\":$cors_origins,\"AllowedMethod\":[\"GET\",\"POST\",\"PUT\",\"HEAD\"],\"AllowedHeader\":[\"*\"],\"ExposeHeader\":[\"ETag\"],\"MaxAgeSeconds\":3600}]}}" >/dev/null

# Playback may also be fetched cross-origin by a <video> element.
ready_bucket_id=$(/garage json-api GetBucketInfo \
    "{\"globalAlias\":\"$GARAGE_BUCKET_READY\"}" | jq -r '.id')
/garage json-api UpdateBucket \
    "{\"id\":\"$ready_bucket_id\",\"body\":{\"corsRules\":[{\"AllowedOrigin\":$cors_origins,\"AllowedMethod\":[\"GET\",\"HEAD\"],\"AllowedHeader\":[\"*\"],\"ExposeHeader\":[\"ETag\"],\"MaxAgeSeconds\":3600}]}}" >/dev/null

echo "garage init complete"
