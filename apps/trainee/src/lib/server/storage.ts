import { createStorage } from "@fitness/storage";
import { requireEnv } from "@fitness/db";

export function createVideoStorage() {
    return createStorage({
        endpoint: requireEnv("GARAGE_S3_ENDPOINT"),
        publicEndpoint: process.env.GARAGE_S3_PUBLIC_ENDPOINT,
        accessKey: requireEnv("GARAGE_ACCESS_KEY_ID"),
        secretKey: requireEnv("GARAGE_SECRET_ACCESS_KEY"),
        region: process.env.GARAGE_REGION ?? "garage",
        bucketOriginal: requireEnv("GARAGE_BUCKET_ORIGINAL"),
        bucketReady: requireEnv("GARAGE_BUCKET_READY"),
        useSSL: process.env.GARAGE_USE_SSL === "true",
        publicUseSSL: process.env.GARAGE_S3_PUBLIC_USE_SSL === "true",
    });
}
