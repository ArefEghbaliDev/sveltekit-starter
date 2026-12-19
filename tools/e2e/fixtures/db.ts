import { Pool } from "pg";
import { assertTestDatabaseUrl, createTestDb } from "@fitness/db/testing";
import type { Database } from "@fitness/db";

let pool: Pool | undefined;
let ormHandle: ReturnType<typeof createTestDb> | undefined;

export function testDatabaseUrl(): string {
    const url = process.env.DATABASE_URL;

    if (!url) throw new Error("DATABASE_URL is not set for the e2e suite");

    assertTestDatabaseUrl(url);
    return url;
}

export function db(): Pool {
    pool ??= new Pool({ connectionString: testDatabaseUrl() });
    return pool;
}

export function orm(): Database {
    ormHandle ??= createTestDb(testDatabaseUrl());
    return ormHandle.db;
}

export async function closeDb(): Promise<void> {
    await ormHandle?.close();
    ormHandle = undefined;
    await pool?.end();
    pool = undefined;
}

let counter = Math.floor(Math.random() * 1_000_000);

/**
 * A unique, schema-valid mobile number per worker and call, so parallel
 * workers never share users. The random start keeps numbers unique across
 * worker restarts too.
 */
export function phoneNumber(workerIndex: number): string {
    counter += 1;
    const worker = String(workerIndex).padStart(2, "0").slice(-2);
    return `09${worker}${String(counter).padStart(7, "0").slice(-7)}`;
}
