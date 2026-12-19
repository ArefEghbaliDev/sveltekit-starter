import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { coachSubscription, subscriptionPlan } from "@fitness/db";
import { createTestCoach, createTestDb, prepareTestDatabase, resetTestDatabase } from "@fitness/db/testing";
import { asUser } from "../../testing/harness.ts";
import { presignVideoUpload } from "../features/video/data.remote.ts";
import { getActiveSubscription, hasActiveSubscription } from "./subscription-access.ts";

const { db, close } = createTestDb();

beforeAll(async () => {
    await prepareTestDatabase();
});

beforeEach(async () => {
    await resetTestDatabase();
});

afterAll(async () => {
    await close();
});

async function planByDuration(duration: "trial" | "one_month") {
    const [row] = await db.select().from(subscriptionPlan).where(eq(subscriptionPlan.duration, duration));
    return row;
}

describe("subscription access", () => {
    it("allows an active, unexpired subscription", async () => {
        const coach = await createTestCoach(db);
        const trial = await planByDuration("trial");
        const now = new Date();

        await db.insert(coachSubscription).values({
            coachId: coach.coach.id,
            planId: trial.id,
            status: "active",
            startsAt: now,
            endsAt: new Date(now.getTime() + 60_000),
        });

        const subscription = await getActiveSubscription(coach.coach.id, now);
        expect(subscription?.planId).toBe(trial.id);
        expect(await hasActiveSubscription(coach.coach.id, now)).toBe(true);
    });

    it.each([
        {
            name: "past endsAt",
            status: "active" as const,
            startsAt: new Date(Date.now() - 120_000),
            endsAt: new Date(Date.now() - 60_000),
        },
        {
            name: "expired status",
            status: "expired" as const,
            startsAt: new Date(Date.now() - 60_000),
            endsAt: new Date(Date.now() + 60_000),
        },
        {
            name: "pending status",
            status: "pending" as const,
            startsAt: null,
            endsAt: null,
        },
        {
            name: "cancelled status",
            status: "cancelled" as const,
            startsAt: null,
            endsAt: null,
        },
    ])("denies $name", async ({ status, startsAt, endsAt }) => {
        const coach = await createTestCoach(db);
        const trial = await planByDuration("trial");
        const now = new Date();

        await db.insert(coachSubscription).values({
            coachId: coach.coach.id,
            planId: trial.id,
            status,
            startsAt,
            endsAt,
        });

        expect(await getActiveSubscription(coach.coach.id, now)).toBeNull();
        expect(await hasActiveSubscription(coach.coach.id, now)).toBe(false);
    });

    it("denies an active subscription whose endsAt equals now", async () => {
        const coach = await createTestCoach(db);
        const trial = await planByDuration("trial");
        const now = new Date("2030-01-01T00:00:00.000Z");

        await db.insert(coachSubscription).values({
            coachId: coach.coach.id,
            planId: trial.id,
            status: "active",
            startsAt: new Date(now.getTime() - 60_000),
            endsAt: now,
        });

        expect(await getActiveSubscription(coach.coach.id, now)).toBeNull();
    });

    it("denies a coach with no subscription", async () => {
        const coach = await createTestCoach(db);

        expect(await getActiveSubscription(coach.coach.id)).toBeNull();
        expect(await hasActiveSubscription(coach.coach.id)).toBe(false);
    });

    it("rejects protected commands before they mutate", async () => {
        const coach = await createTestCoach(db);

        await expect(
            asUser(
                { id: coach.coach.id },
                () =>
                    presignVideoUpload({
                        movementId: null,
                        mimeType: "video/mp4",
                        extension: "mp4",
                    }),
                "POST",
                false,
            ),
        ).rejects.toMatchObject({ status: 403 });
    });
});
