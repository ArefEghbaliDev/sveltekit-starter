import { prepareTestDatabase } from "@fitness/db/testing";

// Ensures the dedicated e2e database exists, is migrated to the latest schema
// and starts from a clean, seeded state before the dev servers boot.
export default async function globalSetup(): Promise<void> {
    await prepareTestDatabase();
}
