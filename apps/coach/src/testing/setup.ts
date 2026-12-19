import { resolveTestDatabaseUrl } from "@fitness/db/testing";

// Runs before every server/integration test file: point DATABASE_URL at the
// coach test database.
resolveTestDatabaseUrl("coach");

process.env.GARAGE_S3_ENDPOINT ??= "127.0.0.1:3900";
process.env.GARAGE_ACCESS_KEY_ID ??= "test";
process.env.GARAGE_SECRET_ACCESS_KEY ??= "test";
process.env.GARAGE_BUCKET_ORIGINAL ??= "fitness-videos-original";
process.env.GARAGE_BUCKET_READY ??= "fitness-videos-ready";
