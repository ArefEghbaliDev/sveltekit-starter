import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { coach, coachSubscription, subscriptionPlan } from "@fitness/db";
import { createTestCoach, createTestDb, createTestTrainee, prepareTestDatabase, resetTestDatabase } from "@fitness/db/testing";
import { asUser } from "../../../testing/harness.ts";
import { changeSubscription, completeOnboarding, getSubscriptionPlans } from "./data.remote.ts";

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

describe("getSubscriptionPlans", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getSubscriptionPlans())).rejects.toMatchObject({
            status: 401,
        });
    });

    it("returns active plans in duration order", async () => {
        const coachUser = await createTestCoach(db, { isOnboarded: false });
        await db.update(subscriptionPlan).set({ isActive: false }).where(eq(subscriptionPlan.duration, "one_year"));

        const plans = await asUser({ id: coachUser.coach.id }, () => getSubscriptionPlans());

        expect(plans.map((row) => row.duration)).toEqual(["trial", "one_month", "three_months"]);
    });

    it("hides the trial from a coach who already used it", async () => {
        const coachUser = await createTestCoach(db);
        const trial = await planByDuration("trial");
        await db.insert(coachSubscription).values({
            coachId: coachUser.coach.id,
            planId: trial.id,
            status: "expired",
            startsAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
            endsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
        });

        const plans = await asUser({ id: coachUser.coach.id }, () => getSubscriptionPlans());

        expect(plans.map((row) => row.duration)).toEqual(["one_month", "three_months", "one_year"]);
    });
});

describe("completeOnboarding", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(
            asUser(
                null,
                () =>
                    completeOnboarding({
                        description: "مربی بدنسازی با ده سال تجربه",
                        subscriptionId: crypto.randomUUID(),
                    }),
                "POST",
            ),
        ).rejects.toMatchObject({ status: 401 });
    });

    it("rejects a non-coach account", async () => {
        const seeded = await createTestTrainee(db);
        const trial = await planByDuration("trial");

        await expect(
            asUser(
                { id: seeded.trainee.id },
                () =>
                    completeOnboarding({
                        description: "مربی بدنسازی با ده سال تجربه",
                        subscriptionId: trial.id,
                    }),
                "POST",
            ),
        ).rejects.toMatchObject({ status: 403 });
    });

    it("rejects an unknown subscription", async () => {
        const coachUser = await createTestCoach(db, { isOnboarded: false });

        await expect(
            asUser(
                { id: coachUser.coach.id },
                () =>
                    completeOnboarding({
                        description: "مربی بدنسازی با ده سال تجربه",
                        subscriptionId: crypto.randomUUID(),
                    }),
                "POST",
            ),
        ).rejects.toMatchObject({ status: 400 });
    });

    it("activates the trial subscription and marks the coach onboarded", async () => {
        const coachUser = await createTestCoach(db, { isOnboarded: false });
        const trial = await planByDuration("trial");

        await asUser(
            { id: coachUser.coach.id },
            () =>
                completeOnboarding({
                    description: "مربی بدنسازی با ده سال تجربه",
                    subscriptionId: trial.id,
                }),
            "POST",
        );

        const [coachRow] = await db.select().from(coach).where(eq(coach.id, coachUser.coach.id));
        expect(coachRow.is_onboarded).toBe(true);
        expect(coachRow.description).toBe("مربی بدنسازی با ده سال تجربه");

        const [subscription] = await db.select().from(coachSubscription).where(eq(coachSubscription.coachId, coachUser.coach.id));
        expect(subscription).toMatchObject({ planId: trial.id, status: "active" });
        expect(subscription.startsAt).not.toBeNull();
        expect(subscription.endsAt).not.toBeNull();
    });

    it("keeps a paid subscription pending until payment", async () => {
        const coachUser = await createTestCoach(db, { isOnboarded: false });
        const paid = await planByDuration("one_month");

        await asUser(
            { id: coachUser.coach.id },
            () =>
                completeOnboarding({
                    description: "مربی بدنسازی با ده سال تجربه",
                    subscriptionId: paid.id,
                }),
            "POST",
        );

        const [subscription] = await db.select().from(coachSubscription).where(eq(coachSubscription.coachId, coachUser.coach.id));
        expect(subscription).toMatchObject({ planId: paid.id, status: "pending" });
        expect(subscription.startsAt).toBeNull();
    });

    it("stores the normalized telegram and whatsapp contacts", async () => {
        const coachUser = await createTestCoach(db, { isOnboarded: false });
        const trial = await planByDuration("trial");

        await asUser(
            { id: coachUser.coach.id },
            () =>
                completeOnboarding({
                    description: "مربی بدنسازی با ده سال تجربه",
                    subscriptionId: trial.id,
                    telegramUsername: "@MyCoach",
                    whatsappPhone: "09123456789",
                }),
            "POST",
        );

        const [coachRow] = await db.select().from(coach).where(eq(coach.id, coachUser.coach.id));
        expect(coachRow.telegramUsername).toBe("mycoach");
        expect(coachRow.whatsappPhone).toBe("989123456789");
    });

    it("leaves the social contacts null when omitted", async () => {
        const coachUser = await createTestCoach(db, { isOnboarded: false });
        const trial = await planByDuration("trial");

        await asUser(
            { id: coachUser.coach.id },
            () =>
                completeOnboarding({
                    description: "مربی بدنسازی با ده سال تجربه",
                    subscriptionId: trial.id,
                    telegramUsername: "",
                    whatsappPhone: "",
                }),
            "POST",
        );

        const [coachRow] = await db.select().from(coach).where(eq(coach.id, coachUser.coach.id));
        expect(coachRow.telegramUsername).toBeNull();
        expect(coachRow.whatsappPhone).toBeNull();
    });

    it("rejects invalid social contacts", async () => {
        const coachUser = await createTestCoach(db, { isOnboarded: false });
        const trial = await planByDuration("trial");

        await expect(
            asUser(
                { id: coachUser.coach.id },
                () =>
                    completeOnboarding({
                        description: "مربی بدنسازی با ده سال تجربه",
                        subscriptionId: trial.id,
                        telegramUsername: "ab",
                        whatsappPhone: "+98912",
                    }),
                "POST",
            ),
        ).rejects.toThrow();
    });

    it("rejects onboarding twice", async () => {
        const coachUser = await createTestCoach(db);
        const trial = await planByDuration("trial");

        await expect(
            asUser(
                { id: coachUser.coach.id },
                () =>
                    completeOnboarding({
                        description: "مربی بدنسازی با ده سال تجربه",
                        subscriptionId: trial.id,
                    }),
                "POST",
            ),
        ).rejects.toMatchObject({ status: 409 });
    });
});

describe("changeSubscription", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(
            asUser(null, () => changeSubscription({ subscriptionId: crypto.randomUUID() }), "POST"),
        ).rejects.toMatchObject({ status: 401 });
    });

    it("rejects a non-coach account", async () => {
        const seeded = await createTestTrainee(db);
        const trial = await planByDuration("trial");

        await expect(
            asUser({ id: seeded.trainee.id }, () => changeSubscription({ subscriptionId: trial.id }), "POST"),
        ).rejects.toMatchObject({ status: 403 });
    });

    it("rejects an unknown or inactive subscription", async () => {
        const coachUser = await createTestCoach(db);
        const trial = await planByDuration("trial");

        await expect(
            asUser({ id: coachUser.coach.id }, () => changeSubscription({ subscriptionId: crypto.randomUUID() }), "POST"),
        ).rejects.toMatchObject({ status: 400 });

        await db.update(subscriptionPlan).set({ isActive: false }).where(eq(subscriptionPlan.duration, "trial"));

        await expect(
            asUser({ id: coachUser.coach.id }, () => changeSubscription({ subscriptionId: trial.id }), "POST"),
        ).rejects.toMatchObject({ status: 400 });
    });

    it("inserts an active trial subscription when none exists", async () => {
        const coachUser = await createTestCoach(db);
        const trial = await planByDuration("trial");

        await asUser({ id: coachUser.coach.id }, () => changeSubscription({ subscriptionId: trial.id }), "POST");

        const rows = await db.select().from(coachSubscription).where(eq(coachSubscription.coachId, coachUser.coach.id));

        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ planId: trial.id, status: "active" });
        expect(rows[0].startsAt).not.toBeNull();
        expect(rows[0].endsAt).not.toBeNull();
    });

    it("preserves the previous row when activating a first trial", async () => {
        const coachUser = await createTestCoach(db);
        const trial = await planByDuration("trial");
        const paid = await planByDuration("one_month");

        const [existing] = await db
            .insert(coachSubscription)
            .values({ coachId: coachUser.coach.id, planId: paid.id, status: "pending" })
            .returning();

        await asUser({ id: coachUser.coach.id }, () => changeSubscription({ subscriptionId: trial.id }), "POST");

        const rows = await db.select().from(coachSubscription).where(eq(coachSubscription.coachId, coachUser.coach.id));

        expect(rows).toHaveLength(2);
        expect(rows.find((row) => row.id === existing.id)).toMatchObject({
            planId: paid.id,
            status: "cancelled",
        });
        expect(rows.find((row) => row.id !== existing.id)).toMatchObject({
            planId: trial.id,
            status: "active",
        });
    });

    it("replaces an active trial with a pending paid subscription", async () => {
        const coachUser = await createTestCoach(db);
        const trial = await planByDuration("trial");
        const paid = await planByDuration("one_month");
        const now = new Date();

        await db.insert(coachSubscription).values({
            coachId: coachUser.coach.id,
            planId: trial.id,
            status: "active",
            startsAt: now,
            endsAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        });

        await asUser({ id: coachUser.coach.id }, () => changeSubscription({ subscriptionId: paid.id }), "POST");

        const rows = await db.select().from(coachSubscription).where(eq(coachSubscription.coachId, coachUser.coach.id));

        expect(rows).toHaveLength(2);
        expect(rows.find((row) => row.planId === trial.id)).toMatchObject({ status: "cancelled" });
        expect(rows.find((row) => row.planId === paid.id)).toMatchObject({ status: "pending" });
    });

    it("rejects reusing the trial after it expired", async () => {
        const coachUser = await createTestCoach(db);
        const trial = await planByDuration("trial");
        const now = new Date();

        await db.insert(coachSubscription).values({
            coachId: coachUser.coach.id,
            planId: trial.id,
            status: "active",
            startsAt: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000),
            endsAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        });

        await expect(
            asUser({ id: coachUser.coach.id }, () => changeSubscription({ subscriptionId: trial.id }), "POST"),
        ).rejects.toMatchObject({ status: 400 });
    });
});
