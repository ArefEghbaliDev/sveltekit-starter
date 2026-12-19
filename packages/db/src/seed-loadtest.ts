import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { and, eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { getDb, requireEnv } from "./client.ts";
import { assertDevDatabaseUrl } from "./dev-seed-guard.ts";
import { account, user } from "./auth-schema.ts";
import { coach, coachSubscription, subscriptionPlan, trainee } from "./schema.ts";

// Bulk accounts for the k6 load test (tools/loadtest). Re-running refreshes
// the same phone numbers and rewrites the k6 user pool, so it is idempotent.

const PASSWORD = "LoadTest123!";
const TRAINEE_COUNT = Number(process.env.LOADTEST_TRAINEES ?? 50);
const COACH_COUNT = Number(process.env.LOADTEST_COACHES ?? 10);

// 0935/0936 keep clear of the 0912... numbers used by seed-dev.
const traineePhone = (index: number) => `0935000${String(index).padStart(4, "0")}`;
const coachPhone = (index: number) => `0936000${String(index).padStart(4, "0")}`;

assertDevDatabaseUrl(requireEnv("DATABASE_URL"));
const db = getDb();

async function upsertUser(name: string, phoneNumber: string): Promise<string> {
    const email = `${phoneNumber}@user.invalid`;

    const [row] = await db
        .insert(user)
        .values({
            id: crypto.randomUUID(),
            name,
            email,
            emailVerified: true,
            phoneNumber,
            phoneNumberVerified: true,
        })
        .onConflictDoUpdate({
            target: user.phoneNumber,
            set: { name, email, updatedAt: new Date() },
        })
        .returning({ id: user.id });

    await db.delete(account).where(and(eq(account.userId, row.id), eq(account.providerId, "credential")));
    await db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: row.id,
        providerId: "credential",
        userId: row.id,
        password: await hashPassword(PASSWORD),
    });

    return row.id;
}

const coachPhones = Array.from({ length: COACH_COUNT }, (_, index) => coachPhone(index));
const coachIds: string[] = [];

for (const [index, phoneNumber] of coachPhones.entries()) {
    const id = await upsertUser(`مربی تست ${index + 1}`, phoneNumber);
    coachIds.push(id);

    await db
        .insert(coach)
        .values({
            id,
            code: `lt${String(index).padStart(3, "0")}`,
            province: "تهران",
            city: "تهران",
            is_onboarded: true,
        })
        .onConflictDoUpdate({
            target: coach.id,
            set: { province: "تهران", city: "تهران", is_onboarded: true },
        });
}

const traineePhones = Array.from({ length: TRAINEE_COUNT }, (_, index) => traineePhone(index));

// Coaches need an active subscription or every coach page redirects to
// /subscription. Take whatever plan the reference seed created.
const [subscription] = await db.select({ id: subscriptionPlan.id }).from(subscriptionPlan).limit(1);

if (coachIds.length > 0 && !subscription) {
    console.error("Reference data is missing. Run `vp run db:seed` first.");
    process.exit(1);
}

if (subscription) {
    await db.delete(coachSubscription).where(inArray(coachSubscription.coachId, coachIds));
    for (const coachId of coachIds) {
        await db.insert(coachSubscription).values({
            coachId,
            planId: subscription.id,
            status: "active",
            startsAt: new Date(Date.now() - 86_400_000),
            endsAt: new Date(Date.now() + 30 * 86_400_000),
        });
    }
}

for (const [index, phoneNumber] of traineePhones.entries()) {
    const id = await upsertUser(`ورزشکار تست ${index + 1}`, phoneNumber);
    const coachId = coachIds.length > 0 ? coachIds[index % coachIds.length] : null;

    await db
        .insert(trainee)
        .values({
            id,
            coachId,
            gender: index % 2 === 0 ? "male" : "female",
            province: "تهران",
            city: "تهران",
            is_onboarded: true,
            is_suspended: false,
            suspension_reason: null,
        })
        .onConflictDoUpdate({
            target: trainee.id,
            set: { coachId, is_onboarded: true, is_suspended: false, suspension_reason: null },
        });
}

const output = fileURLToPath(new URL("../../../tools/loadtest/users.json", import.meta.url));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify({ password: PASSWORD, coaches: coachPhones, trainees: traineePhones }, null, 2)}\n`);

console.log(`Seeded ${COACH_COUNT} coaches and ${TRAINEE_COUNT} trainees.`);
console.log(`k6 user pool written to ${output}`);

process.exit(0);
