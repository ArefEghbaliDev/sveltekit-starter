import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb, type Database } from "./client.ts";
import {
    category,
    coach,
    coachTraineeRequest,
    movement,
    plan,
    planMovement,
    planRequest,
    planSession,
    subscriptionPlan,
    trainee,
} from "./schema.ts";
import { user } from "./auth-schema.ts";
import type { ChangeSubscription } from "./notifications.ts";

const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

const categoryNames = [
    "سینه",
    "پشت",
    "سرشانه",
    "جلو بازو",
    "پشت بازو",
    "چهارسر ران",
    "همسترینگ",
    "باسن",
    "ابداکتور ران",
    "اداکتور ران",
    "ساق پا",
    "شکم",
    "پهلو",
    "فیله کمر",
    "ساعد",
];

const subscriptionPlans = [
    { duration: "trial" as const, price: 0 },
    { duration: "one_month" as const, price: 970_000 },
    { duration: "three_months" as const, price: 2_760_000 },
    { duration: "one_year" as const, price: 10_200_000 },
];

function databaseName(connectionString: string): string {
    const url = new URL(connectionString);
    return decodeURIComponent(url.pathname.replace(/^\//, ""));
}

function withDatabase(connectionString: string, database: string): string {
    const url = new URL(connectionString);
    url.pathname = `/${database}`;
    return url.toString();
}

/** Refuses to touch anything that is not clearly a throwaway test database. */
export function assertTestDatabaseUrl(connectionString: string): void {
    const name = databaseName(connectionString);

    if (!name.endsWith("_test")) {
        throw new Error(`Refusing to run tests against "${name}": the database name must end with "_test".`);
    }
}

/**
 * Resolves the database used by a test suite and writes it back to `DATABASE_URL`.
 *
 * An explicit `DATABASE_URL` that already ends in `_test` (from `.env.test`) wins.
 * Otherwise the dev database name is suffixed, e.g. `gymlab` -> `gymlab_trainee_test`,
 * so suites that run in parallel never share a database.
 */
export function resolveTestDatabaseUrl(suffix?: string): string {
    const configured = process.env.DATABASE_URL;

    if (!configured) {
        throw new Error("DATABASE_URL is not set. Copy .env.example to .env or set it in .env.test.");
    }

    const name = databaseName(configured);
    const resolved = name.endsWith("_test")
        ? configured
        : withDatabase(configured, suffix ? `${name}_${suffix}_test` : `${name}_test`);

    assertTestDatabaseUrl(resolved);
    process.env.DATABASE_URL = resolved;

    return resolved;
}

/** Creates the test database on the same server when it does not exist yet. */
export async function ensureTestDatabase(connectionString = resolveTestDatabaseUrl()): Promise<void> {
    assertTestDatabaseUrl(connectionString);

    const admin = new Client({ connectionString: withDatabase(connectionString, "postgres") });
    await admin.connect();

    try {
        const name = databaseName(connectionString);
        const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [name]);

        if (rowCount === 0) {
            const quoted = `"${name.replaceAll('"', '""')}"`;
            try {
                await admin.query(`create database ${quoted}`);
            } catch (error) {
                // Another worker may have created it between the check and the create.
                if ((error as { code?: string }).code !== "42P04") throw error;
            }
        }
    } finally {
        await admin.end();
    }
}

/** Applies every migration from packages/db/drizzle. */
export async function migrateTestDatabase(connectionString = resolveTestDatabaseUrl()): Promise<void> {
    assertTestDatabaseUrl(connectionString);

    const db = drizzle(connectionString);

    try {
        await migrate(db, { migrationsFolder });
    } finally {
        await db.$client.end();
    }
}

/** Empties every public table (drizzle's own migrations table lives in its schema). */
export async function truncateTestDatabase(connectionString = resolveTestDatabaseUrl()): Promise<void> {
    assertTestDatabaseUrl(connectionString);

    const client = new Client({ connectionString });
    await client.connect();

    try {
        const { rows } = await client.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");

        if (rows.length) {
            const tables = rows.map((row) => `"public"."${row.tablename}"`).join(", ");
            await client.query(`truncate table ${tables} restart identity cascade`);
        }
    } finally {
        await client.end();
    }
}

/** Inserts the reference data the apps expect (categories, subscription plans). */
export async function seedTestDatabase(connectionString = resolveTestDatabaseUrl()): Promise<void> {
    assertTestDatabaseUrl(connectionString);

    const db = drizzle(connectionString);

    try {
        const now = Date.now();

        await db
            .insert(category)
            .values(
                categoryNames.map((name, index) => ({
                    name,
                    createdAt: new Date(now - index * 1000),
                })),
            )
            .onConflictDoNothing({ target: category.name });

        for (const plan of subscriptionPlans) {
            await db
                .insert(subscriptionPlan)
                .values(plan)
                .onConflictDoUpdate({
                    target: subscriptionPlan.duration,
                    set: { price: plan.price, isActive: true, updatedAt: new Date() },
                });
        }
    } finally {
        await db.$client.end();
    }
}

/**
 * Creates/migrates the test database and resets its data.
 * Call once per test file (or from a global setup) before the suite runs.
 */
export async function prepareTestDatabase(connectionString = resolveTestDatabaseUrl()): Promise<string> {
    await ensureTestDatabase(connectionString);
    await migrateTestDatabase(connectionString);
    await truncateTestDatabase(connectionString);
    await seedTestDatabase(connectionString);

    return connectionString;
}

/** Truncates and re-seeds between tests inside one suite. */
export async function resetTestDatabase(connectionString = resolveTestDatabaseUrl()): Promise<void> {
    await truncateTestDatabase(connectionString);
    await seedTestDatabase(connectionString);
}

// ---------- fixtures ----------

export function createTestDb(connectionString = resolveTestDatabaseUrl()): {
    db: Database;
    close: () => Promise<void>;
} {
    assertTestDatabaseUrl(connectionString);
    const db = createDb({ connectionString });
    return { db, close: () => db.$client.end() };
}

let phoneCounter = 0;

/** A unique, schema-valid local mobile number (`09` + 9 digits) for parallel workers. */
export function testPhoneNumber(workerId = process.env.VITEST_WORKER_ID ?? "0"): string {
    const worker = String(workerId).replace(/\D/g, "").slice(-2).padStart(2, "0");
    const counter = String(++phoneCounter).padStart(7, "0");
    return `09${worker}${counter}`;
}

export async function createTestUser(db: Database, overrides: { id?: string; name?: string; phoneNumber?: string } = {}) {
    const phoneNumber = overrides.phoneNumber ?? testPhoneNumber();
    const [row] = await db
        .insert(user)
        .values({
            id: overrides.id ?? crypto.randomUUID(),
            name: overrides.name ?? "کاربر تست",
            email: `${phoneNumber}@user.invalid`,
            phoneNumber,
            phoneNumberVerified: true,
        })
        .returning();

    return row;
}

const CODE_ALPHABET = "2346789abcdefghjkmnpqrstuvwxyz";

export function testCoachCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export async function createTestCoach(
    db: Database,
    overrides: {
        name?: string;
        code?: string;
        province?: string;
        city?: string;
        isOnboarded?: boolean;
        phoneNumber?: string;
    } = {},
) {
    const testUser = await createTestUser(db, {
        name: overrides.name ?? "مربی تست",
        phoneNumber: overrides.phoneNumber,
    });
    const [coachRow] = await db
        .insert(coach)
        .values({
            id: testUser.id,
            code: overrides.code ?? testCoachCode(),
            province: overrides.province ?? "تهران",
            city: overrides.city ?? "تهران",
            is_onboarded: overrides.isOnboarded ?? true,
        })
        .returning();

    return { user: testUser, coach: coachRow };
}

export async function createTestTrainee(
    db: Database,
    overrides: {
        name?: string;
        coachId?: string | null;
        phoneNumber?: string;
        isOnboarded?: boolean;
        isSuspended?: boolean;
        suspensionReason?: string | null;
    } = {},
) {
    const testUser = await createTestUser(db, {
        name: overrides.name ?? "ورزشکار تست",
        phoneNumber: overrides.phoneNumber,
    });
    const [traineeRow] = await db
        .insert(trainee)
        .values({
            id: testUser.id,
            coachId: overrides.coachId ?? null,
            gender: "male",
            province: "تهران",
            city: "تهران",
            is_onboarded: overrides.isOnboarded ?? true,
            is_suspended: overrides.isSuspended ?? false,
            suspension_reason: overrides.suspensionReason ?? null,
        })
        .returning();

    return { user: testUser, trainee: traineeRow };
}

export async function createTestMovement(db: Database, coachId: string, overrides: { name?: string } = {}) {
    const [row] = await db
        .insert(movement)
        .values({ coachId, name: overrides.name ?? "حرکت تست" })
        .returning();

    return row;
}

export async function createTestWorkoutPlan(
    db: Database,
    input: {
        coachId: string;
        traineeId: string;
        title?: string;
        duration?: number;
        requestId?: string | null;
        sessions: Array<{
            name: string;
            movements: Array<{
                movementId: string;
                sets?: number;
                reps?: number;
                description?: string | null;
            }>;
        }>;
    },
) {
    const [planRow] = await db
        .insert(plan)
        .values({
            coachId: input.coachId,
            traineeId: input.traineeId,
            title: input.title ?? "برنامه تست",
            type: "workout",
            duration: input.duration ?? 1,
            requestId: input.requestId ?? null,
        })
        .returning();

    const sessions = [];
    for (const [index, session] of input.sessions.entries()) {
        const [sessionRow] = await db
            .insert(planSession)
            .values({ planId: planRow.id, position: index + 1, name: session.name })
            .returning();

        const movementRows = await db
            .insert(planMovement)
            .values(
                session.movements.map((item, movementIndex) => ({
                    sessionId: sessionRow.id,
                    movementId: item.movementId,
                    position: movementIndex + 1,
                    sets: item.sets ?? 3,
                    reps: item.reps ?? 10,
                    description: item.description ?? null,
                })),
            )
            .returning();

        sessions.push({ session: sessionRow, movements: movementRows });
    }

    return { plan: planRow, sessions };
}

export async function createTestPlanRequest(
    db: Database,
    input: {
        coachId: string;
        traineeId: string;
        type?: "workout" | "diet";
        notes?: string | null;
    },
) {
    const [row] = await db
        .insert(planRequest)
        .values({
            coachId: input.coachId,
            traineeId: input.traineeId,
            type: input.type ?? "workout",
            notes: input.notes ?? null,
        })
        .returning();

    return row;
}

export async function createTestConnectionRequest(db: Database, input: { coachId: string; traineeId: string }) {
    const [row] = await db
        .insert(coachTraineeRequest)
        .values({ coachId: input.coachId, traineeId: input.traineeId, status: "pending" })
        .returning();

    return row;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Resolves once the subscription wakes. When `notify` is given it is retried
 * until the wake arrives, which absorbs the cold-start race where a
 * notification fires before the LISTEN connection is established.
 */
export async function waitForSubscriptionWake(
    subscription: ChangeSubscription,
    options: { notify?: () => Promise<void>; timeoutMs?: number } = {},
): Promise<void> {
    const pending = subscription.next();
    const deadline = Date.now() + (options.timeoutMs ?? 10_000);

    for (;;) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error("timed out waiting for subscription wake");

        const woke = await Promise.race([pending.then(() => true), delay(Math.min(200, remaining)).then(() => false)]);
        if (woke) return;

        await options.notify?.();
    }
}

/** Resolves true if the subscription wakes within `timeoutMs`, otherwise false. */
export async function subscriptionWokeWithin(subscription: ChangeSubscription, timeoutMs: number): Promise<boolean> {
    return Promise.race([subscription.next().then(() => true), delay(timeoutMs).then(() => false)]);
}
