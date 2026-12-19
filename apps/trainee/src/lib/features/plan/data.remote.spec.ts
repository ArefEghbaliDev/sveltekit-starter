import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { plan, planMeal, planSession, planSessionHistory, trainee } from "@fitness/db";
import {
    createTestCoach,
    createTestDb,
    createTestMovement,
    createTestTrainee,
    createTestWorkoutPlan,
    prepareTestDatabase,
    resetTestDatabase,
} from "@fitness/db/testing";
import { asUser } from "../../../testing/harness.ts";
import { getActiveDietPlan, getPlanHistory } from "#lib/server/plan.ts";
import { getPlanMealsFn, getPlanSessionsFn, getSessionMovementsFn, getSessionOverviewFn } from "./data.remote.ts";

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

async function seedPlan(duration = 2) {
    const coach = await createTestCoach(db);
    const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
    const first = await createTestMovement(db, coach.coach.id, { name: "پرس سینه" });
    const second = await createTestMovement(db, coach.coach.id, { name: "اسکات" });

    const { plan, sessions } = await createTestWorkoutPlan(db, {
        coachId: coach.coach.id,
        traineeId: trainee.trainee.id,
        duration,
        sessions: [
            { name: "جلسه اول", movements: [{ movementId: first.id }, { movementId: second.id }] },
            { name: "جلسه دوم", movements: [{ movementId: second.id }] },
        ],
    });

    return { trainee, plan, sessions };
}

async function completeSession(planId: string, sessionId: string) {
    await db.insert(planSessionHistory).values({
        planId,
        sessionId,
        durationSec: 60,
        archived: false,
    });
}

describe("getPlanSessionsFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getPlanSessionsFn({ planId: crypto.randomUUID() }))).rejects.toMatchObject({
            status: 401,
        });
    });

    it("hides another trainee's plan", async () => {
        const seeded = await seedPlan();
        const other = await createTestTrainee(db);

        await expect(asUser({ id: other.trainee.id }, () => getPlanSessionsFn({ planId: seeded.plan.id }))).rejects.toMatchObject(
            { status: 404 },
        );
    });

    it("returns sessions ordered and the current session id", async () => {
        const seeded = await seedPlan(2);
        const user = { id: seeded.trainee.trainee.id };

        const first = await asUser(user, () => getPlanSessionsFn({ planId: seeded.plan.id }));
        expect(first.sessions.map((session) => session.position)).toEqual([1, 2]);
        expect(first.currentSessionId).toBe(seeded.sessions[0].session.id);

        await completeSession(seeded.plan.id, seeded.sessions[0].session.id);
        const second = await asUser(user, () => getPlanSessionsFn({ planId: seeded.plan.id }));
        expect(second.currentSessionId).toBe(seeded.sessions[1].session.id);
    });
});

describe("getSessionOverviewFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(
            asUser(null, () =>
                getSessionOverviewFn({
                    planId: crypto.randomUUID(),
                    sessionId: crypto.randomUUID(),
                }),
            ),
        ).rejects.toMatchObject({ status: 401 });
    });

    it("hides another trainee's session", async () => {
        const seeded = await seedPlan();
        const other = await createTestTrainee(db);

        await expect(
            asUser({ id: other.trainee.id }, () =>
                getSessionOverviewFn({
                    planId: seeded.plan.id,
                    sessionId: seeded.sessions[0].session.id,
                }),
            ),
        ).rejects.toMatchObject({ status: 404 });
    });

    it("offers to start the first session, then to continue it", async () => {
        const seeded = await seedPlan(2);
        const user = { id: seeded.trainee.trainee.id };
        const params = { planId: seeded.plan.id, sessionId: seeded.sessions[0].session.id };

        const before = await asUser(user, () => getSessionOverviewFn(params));
        expect(before.isCurrent).toBe(true);
        expect(before.action).toBe("start");
        expect(before.currentWeek).toBe(1);
        expect(before.completionPercent).toBe(0);

        await db.update(planSession).set({ startDate: new Date() }).where(eq(planSession.id, seeded.sessions[0].session.id));

        const after = await asUser(user, () => getSessionOverviewFn(params));
        expect(after.action).toBe("continue");
    });

    it("tracks completion across weeks", async () => {
        const seeded = await seedPlan(2);
        await completeSession(seeded.plan.id, seeded.sessions[0].session.id);
        await completeSession(seeded.plan.id, seeded.sessions[1].session.id);

        const result = await asUser({ id: seeded.trainee.trainee.id }, () =>
            getSessionOverviewFn({
                planId: seeded.plan.id,
                sessionId: seeded.sessions[0].session.id,
            }),
        );

        expect(result.completedCount).toBe(2);
        expect(result.totalCompletionsNeeded).toBe(4);
        expect(result.currentWeek).toBe(2);
        expect(result.completionPercent).toBe(50);
        expect(result.isPlanComplete).toBe(false);
    });

    it("marks the plan complete after every week is done", async () => {
        const seeded = await seedPlan(1);
        await completeSession(seeded.plan.id, seeded.sessions[0].session.id);
        await completeSession(seeded.plan.id, seeded.sessions[1].session.id);

        const result = await asUser({ id: seeded.trainee.trainee.id }, () =>
            getSessionOverviewFn({
                planId: seeded.plan.id,
                sessionId: seeded.sessions[0].session.id,
            }),
        );

        expect(result.isPlanComplete).toBe(true);
        expect(result.currentSessionPosition).toBeNull();
        expect(result.action).toBeNull();
    });
});

describe("getSessionMovementsFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(
            asUser(null, () =>
                getSessionMovementsFn({
                    planId: crypto.randomUUID(),
                    sessionId: crypto.randomUUID(),
                }),
            ),
        ).rejects.toMatchObject({ status: 401 });
    });

    it("returns the session movements in order", async () => {
        const seeded = await seedPlan();

        const rows = await asUser({ id: seeded.trainee.trainee.id }, () =>
            getSessionMovementsFn({
                planId: seeded.plan.id,
                sessionId: seeded.sessions[0].session.id,
            }),
        );

        expect(rows.map((row) => row.name)).toEqual(["پرس سینه", "اسکات"]);
        expect(rows.map((row) => row.position)).toEqual([1, 2]);
    });

    it("hides another trainee's session movements", async () => {
        const seeded = await seedPlan();
        const other = await createTestTrainee(db);

        await expect(
            asUser({ id: other.trainee.id }, () =>
                getSessionMovementsFn({
                    planId: seeded.plan.id,
                    sessionId: seeded.sessions[0].session.id,
                }),
            ),
        ).rejects.toMatchObject({ status: 404 });
    });
});

async function seedDietPlan() {
    const coach = await createTestCoach(db);
    const trainee = await createTestTrainee(db, { coachId: coach.coach.id });

    const [dietPlan] = await db
        .insert(plan)
        .values({
            coachId: coach.coach.id,
            traineeId: trainee.trainee.id,
            title: "رژیم تست",
            type: "diet",
            duration: 2,
        })
        .returning();

    await db.insert(planMeal).values([
        { planId: dietPlan!.id, dayOfWeek: 2, position: 1, name: "صبحانه روز دوم" },
        { planId: dietPlan!.id, dayOfWeek: 1, position: 2, name: "شام روز اول" },
        { planId: dietPlan!.id, dayOfWeek: 1, position: 1, name: "صبحانه روز اول" },
    ]);

    return { coach, trainee, dietPlan: dietPlan! };
}

describe("getPlanMealsFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getPlanMealsFn({ planId: crypto.randomUUID() }))).rejects.toMatchObject({ status: 401 });
    });

    it("returns the trainee's own diet meals ordered by day and position", async () => {
        const seeded = await seedDietPlan();

        const meals = await asUser({ id: seeded.trainee.trainee.id }, () => getPlanMealsFn({ planId: seeded.dietPlan.id }));

        expect(meals.map((meal) => meal.name)).toEqual(["صبحانه روز اول", "شام روز اول", "صبحانه روز دوم"]);
    });

    it("hides another trainee's diet plan and workout plans", async () => {
        const seeded = await seedDietPlan();
        const other = await createTestTrainee(db);
        const workoutSeed = await seedPlan();

        await expect(
            asUser({ id: other.trainee.id }, () => getPlanMealsFn({ planId: seeded.dietPlan.id })),
        ).rejects.toMatchObject({ status: 404 });
        await expect(
            asUser({ id: workoutSeed.trainee.trainee.id }, () => getPlanMealsFn({ planId: workoutSeed.plan.id })),
        ).rejects.toMatchObject({ status: 404 });
    });
});

describe("getPlanHistory / getActiveDietPlan", () => {
    it("returns past plans of every coach except the active ones, with progress", async () => {
        const coachA = await createTestCoach(db, { name: "مربی قبلی" });
        const coachB = await createTestCoach(db, { name: "مربی فعلی" });
        const traineeSeed = await createTestTrainee(db, { coachId: coachB.coach.id });

        const movementA = await createTestMovement(db, coachA.coach.id);
        const previousPlan = await createTestWorkoutPlan(db, {
            coachId: coachA.coach.id,
            traineeId: traineeSeed.trainee.id,
            sessions: [{ name: "جلسه قبلی", movements: [{ movementId: movementA.id }] }],
        });

        const [activeDiet] = await db
            .insert(plan)
            .values({
                coachId: coachB.coach.id,
                traineeId: traineeSeed.trainee.id,
                title: "رژیم فعلی",
                type: "diet",
                duration: 1,
            })
            .returning();

        const endedPlan = await createTestWorkoutPlan(db, {
            coachId: coachB.coach.id,
            traineeId: traineeSeed.trainee.id,
            sessions: [{ name: "جلسه پایان‌یافته", movements: [{ movementId: movementA.id }] }],
        });
        await db.update(plan).set({ completedAt: new Date(), endedReason: "trainee_left" }).where(eq(plan.id, endedPlan.plan.id));

        await expect(getActiveDietPlan(db, traineeSeed.trainee.id)).resolves.toMatchObject({
            id: activeDiet!.id,
        });

        const history = await getPlanHistory(db, traineeSeed.trainee.id, [activeDiet!.id]);

        expect(new Set(history.map((item) => item.id))).toEqual(new Set([previousPlan.plan.id, endedPlan.plan.id]));

        const previous = history.find((item) => item.id === previousPlan.plan.id);
        expect(previous).toMatchObject({
            coachName: "مربی قبلی",
            totalSessions: 1,
            reachedSessions: 0,
            endedReason: null,
        });

        const ended = history.find((item) => item.id === endedPlan.plan.id);
        expect(ended?.endedReason).toBe("trainee_left");

        await db.update(trainee).set({ coachId: null }).where(eq(trainee.id, traineeSeed.trainee.id));

        await expect(getActiveDietPlan(db, traineeSeed.trainee.id)).resolves.toBeUndefined();
    });

    it("reports no current session for a disconnect-ended plan", async () => {
        const seeded = await seedPlan();
        await db.update(plan).set({ completedAt: new Date(), endedReason: "coach_removed" }).where(eq(plan.id, seeded.plan.id));

        const result = await asUser({ id: seeded.trainee.trainee.id }, () => getPlanSessionsFn({ planId: seeded.plan.id }));

        expect(result.currentSessionId).toBeNull();
    });
});
