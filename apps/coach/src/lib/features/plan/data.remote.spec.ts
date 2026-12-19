import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    notifyChanged,
    plan,
    planMeal,
    planMovement,
    planSession,
    planSessionHistory,
} from "@fitness/db";
import {
    createTestCoach,
    createTestDb,
    createTestMovement,
    createTestPlanRequest,
    createTestTrainee,
    createTestWorkoutPlan,
    prepareTestDatabase,
    resetTestDatabase,
} from "@fitness/db/testing";
import type { PlanUpdate } from "@fitness/schema";
import { asUser, nextLiveValue, openLiveStream } from "../../../testing/harness.ts";
import { applyPlanUpdate } from "#lib/server/plan-update.ts";
import {
    getPlanDetailFn,
    getPlanRequestFn,
    getPlansByTypeFn,
    getSessionStatsForPlanIds,
    getTraineeActivePlanTypesFn,
} from "./data.remote.ts";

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

async function seedPlan() {
    const coach = await createTestCoach(db);
    const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
    const first = await createTestMovement(db, coach.coach.id, { name: "پرس سینه" });
    const second = await createTestMovement(db, coach.coach.id, { name: "اسکات" });
    const seeded = await createTestWorkoutPlan(db, {
        coachId: coach.coach.id,
        traineeId: trainee.trainee.id,
        duration: 2,
        sessions: [
            { name: "جلسه اول", movements: [{ movementId: first.id }, { movementId: second.id }] },
            { name: "جلسه دوم", movements: [{ movementId: second.id }] },
        ],
    });

    return { coach, trainee, ...seeded };
}

describe("getPlansByTypeFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getPlansByTypeFn({ type: "all", page: 1 }))).rejects.toMatchObject({ status: 401 });
    });

    it("only lists the coach's own plans", async () => {
        const seeded = await seedPlan();
        const otherCoach = await createTestCoach(db);

        const mine = await asUser({ id: seeded.coach.coach.id }, () => getPlansByTypeFn({ type: "all", page: 1 }));
        const others = await asUser({ id: otherCoach.coach.id }, () => getPlansByTypeFn({ type: "all", page: 1 }));

        expect(mine.data.map((row) => row.id)).toEqual([seeded.plan.id]);
        expect(others.data).toEqual([]);
    });

    it("filters by plan type and paginates", async () => {
        const seeded = await seedPlan();
        await db.insert(plan).values({
            coachId: seeded.coach.coach.id,
            traineeId: seeded.trainee.trainee.id,
            title: "رژیم",
            type: "diet",
            duration: 1,
        });

        const workout = await asUser({ id: seeded.coach.coach.id }, () => getPlansByTypeFn({ type: "workout", page: 1 }));
        expect(workout.data).toHaveLength(1);
        expect(workout.data[0].type).toBe("workout");

        const page = await asUser({ id: seeded.coach.coach.id }, () => getPlansByTypeFn({ type: "all", page: 1, limit: 1 }));
        expect(page.data).toHaveLength(1);
        expect(page.pagination).toMatchObject({
            total: 2,
            totalPages: 2,
            hasNextPage: true,
            hasPrevPage: false,
        });

        const secondPage = await asUser({ id: seeded.coach.coach.id }, () =>
            getPlansByTypeFn({ type: "all", page: 2, limit: 1 }),
        );
        expect(secondPage.pagination).toMatchObject({ hasNextPage: false, hasPrevPage: true });
    });
});

describe("getTraineeActivePlanTypesFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getTraineeActivePlanTypesFn(crypto.randomUUID()))).rejects.toMatchObject({ status: 401 });
    });

    it("returns only active plan types and scopes them to the coach", async () => {
        const seeded = await seedPlan();

        await db.insert(plan).values({
            coachId: seeded.coach.coach.id,
            traineeId: seeded.trainee.trainee.id,
            title: "رژیم قبلی",
            type: "diet",
            duration: 1,
            completedAt: new Date(),
        });

        const types = await asUser({ id: seeded.coach.coach.id }, () => getTraineeActivePlanTypesFn(seeded.trainee.trainee.id));
        expect(types).toEqual(["workout"]);

        const otherCoach = await createTestCoach(db);
        const foreign = await asUser({ id: otherCoach.coach.id }, () => getTraineeActivePlanTypesFn(seeded.trainee.trainee.id));
        expect(foreign).toEqual([]);
    });
});

describe("getPlanDetailFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getPlanDetailFn(crypto.randomUUID()))).rejects.toMatchObject({ status: 401 });
    });

    it("returns the plan with its trainee, sessions and movements", async () => {
        const seeded = await seedPlan();

        const result = await asUser({ id: seeded.coach.coach.id }, () => getPlanDetailFn(seeded.plan.id));

        expect(result.plan.id).toBe(seeded.plan.id);
        expect(result.trainee.id).toBe(seeded.trainee.trainee.id);
        expect(result.sessions.map((session) => session.name)).toEqual(["جلسه اول", "جلسه دوم"]);
        expect(result.sessions[0].movements.map((item) => item.name)).toEqual(["پرس سینه", "اسکات"]);
        expect(result.meals).toEqual([]);
    });

    it("live-yields updated progress and movement status after a progress notification", async () => {
        const seeded = await seedPlan();
        const user = { id: seeded.coach.coach.id };
        const { iterator, abort } = openLiveStream<Awaited<ReturnType<typeof getPlanDetailFn>>>(getPlanDetailFn, user, [
            seeded.plan.id,
        ]);

        try {
            const first = await iterator.next();
            if (first.done) throw new Error("live stream ended unexpectedly");
            expect(first.value.progress).toMatchObject({ totalSessions: 2, reachedSessions: 0 });
            expect(first.value.sessions[0].movements[0].status).toBe("not_started");

            await db
                .update(planMovement)
                .set({ status: "completed" })
                .where(eq(planMovement.id, seeded.sessions[0].movements[0].id));

            const second = await nextLiveValue(iterator, () =>
                notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, seeded.coach.coach.id),
            );
            expect(second.progress).toMatchObject({ totalSessions: 2, reachedSessions: 1 });
            expect(second.sessions[0].movements[0].status).toBe("completed");
        } finally {
            abort();
        }
    }, 15_000);

    it("does not yield when another coach is notified", async () => {
        const seeded = await seedPlan();
        const otherCoach = await createTestCoach(db);
        const user = { id: seeded.coach.coach.id };
        const { iterator, abort } = openLiveStream<Awaited<ReturnType<typeof getPlanDetailFn>>>(getPlanDetailFn, user, [
            seeded.plan.id,
        ]);

        try {
            const first = await iterator.next();
            if (first.done) throw new Error("live stream ended unexpectedly");

            await notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, otherCoach.coach.id);

            const outcome = await Promise.race([
                iterator.next().then(() => "yielded"),
                new Promise<string>((resolve) => setTimeout(() => resolve("timeout"), 800)),
            ]);
            expect(outcome).toBe("timeout");
        } finally {
            abort();
        }
    }, 15_000);

    it("does not leak another coach's plan", async () => {
        const seeded = await seedPlan();
        const otherCoach = await createTestCoach(db);

        await expect(asUser({ id: otherCoach.coach.id }, () => getPlanDetailFn(seeded.plan.id))).rejects.toMatchObject({
            status: 404,
        });
    });
});

describe("getSessionStatsForPlanIds", () => {
    it("returns an empty map for no ids", async () => {
        const coach = await createTestCoach(db);

        await expect(asUser({ id: coach.coach.id }, () => getSessionStatsForPlanIds([]))).resolves.toEqual(new Map());
    });

    it("counts reached sessions from movement statuses", async () => {
        const seeded = await seedPlan();
        const coach = await createTestCoach(db);
        const [firstSession, secondSession] = seeded.sessions;

        await db.update(planMovement).set({ status: "completed" }).where(eq(planMovement.sessionId, firstSession.session.id));

        const stats = await asUser({ id: coach.coach.id }, () => getSessionStatsForPlanIds([seeded.plan.id]));

        expect(stats.get(seeded.plan.id)).toMatchObject({ totalSessions: 2, reachedSessions: 1 });

        await db.update(planMovement).set({ status: "in_progress" }).where(eq(planMovement.sessionId, secondSession.session.id));

        const updated = await asUser({ id: coach.coach.id }, () => getSessionStatsForPlanIds([seeded.plan.id]));
        expect(updated.get(seeded.plan.id)).toMatchObject({ totalSessions: 2, reachedSessions: 2 });
    });
});

describe("plan movement descriptions", () => {
    it("returns each movement's description (null when unset) in the plan detail", async () => {
        const coach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
        const first = await createTestMovement(db, coach.coach.id, { name: "پرس سینه" });
        const second = await createTestMovement(db, coach.coach.id, { name: "اسکات" });
        const seeded = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: trainee.trainee.id,
            sessions: [
                {
                    name: "جلسه اول",
                    movements: [{ movementId: first.id, description: "آرام و کنترل‌شده" }, { movementId: second.id }],
                },
            ],
        });

        const result = await asUser({ id: coach.coach.id }, () => getPlanDetailFn(seeded.plan.id));

        expect(result.sessions[0].movements.map((m) => m.description)).toEqual(["آرام و کنترل‌شده", null]);
    });
});

describe("getPlanRequestFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getPlanRequestFn(crypto.randomUUID()))).rejects.toMatchObject({ status: 401 });
    });

    it("returns null for an invalid id", async () => {
        const coach = await createTestCoach(db);

        await expect(asUser({ id: coach.coach.id }, () => getPlanRequestFn("nope"))).resolves.toBe(null);
    });

    it("returns the coach's own request with the trainee name", async () => {
        const coach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: coach.coach.id, name: "سارا" });
        const request = await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: trainee.trainee.id,
            notes: "برنامه حجم",
        });

        const result = await asUser({ id: coach.coach.id }, () => getPlanRequestFn(request.id));

        expect(result).toMatchObject({
            id: request.id,
            traineeId: trainee.trainee.id,
            traineeName: "سارا",
            notes: "برنامه حجم",
            status: "pending",
        });
    });

    it("hides another coach's request", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
        const request = await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: trainee.trainee.id,
        });

        await expect(asUser({ id: otherCoach.coach.id }, () => getPlanRequestFn(request.id))).resolves.toBeNull();
    });
});

describe("updatePlan", () => {
    function submitUpdate(coachId: string, input: PlanUpdate) {
        return applyPlanUpdate(coachId, input);
    }

    function workoutUpdate(planId: string, movementId: string): PlanUpdate {
        return {
            planId,
            plan: { title: "ویرایش‌شده", description: "توضیح جدید", duration: 6 },
            sessions: [{ name: "جلسه جایگزین", movements: [{ movementId, sets: 5, reps: 5 }] }],
            meals: [],
        };
    }

    async function seedDietPlan() {
        const coach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
        const [dietPlan] = await db
            .insert(plan)
            .values({
                coachId: coach.coach.id,
                traineeId: trainee.trainee.id,
                title: "رژیم قبلی",
                type: "diet",
                duration: 3,
            })
            .returning();

        await db.insert(planMeal).values([
            { planId: dietPlan.id, dayOfWeek: 1, position: 1, name: "صبحانه", calories: 300 },
            { planId: dietPlan.id, dayOfWeek: 2, position: 1, name: "نهار", calories: 500 },
        ]);

        return { coach, trainee, plan: dietPlan };
    }

    async function planRow(planId: string) {
        const [row] = await db.select().from(plan).where(eq(plan.id, planId)).limit(1);
        return row;
    }

    it("replaces a not-started workout plan", async () => {
        const seeded = await seedPlan();
        const replacement = await createTestMovement(db, seeded.coach.coach.id, {
            name: "ددلیفت",
        });

        const outcome = await submitUpdate(seeded.coach.coach.id, workoutUpdate(seeded.plan.id, replacement.id));

        expect(outcome).toMatchObject({ ok: true, planId: seeded.plan.id });

        const updated = await planRow(seeded.plan.id);
        expect(updated).toMatchObject({
            title: "ویرایش‌شده",
            description: "توضیح جدید",
            duration: 6,
            type: "workout",
            traineeId: seeded.trainee.trainee.id,
        });

        const sessions = await db.select().from(planSession).where(eq(planSession.planId, seeded.plan.id));
        expect(sessions.map((session) => session.name)).toEqual(["جلسه جایگزین"]);
        expect(sessions[0].startDate).toBeNull();

        const movements = await db.select().from(planMovement).where(eq(planMovement.sessionId, sessions[0].id));
        expect(movements).toHaveLength(1);
        expect(movements[0]).toMatchObject({
            movementId: replacement.id,
            sets: 5,
            reps: 5,
            status: "not_started",
        });
    });

    it("does not edit another coach's plan", async () => {
        const seeded = await seedPlan();
        const otherCoach = await createTestCoach(db);
        const movementId = seeded.sessions[0].movements[0].movementId;

        const outcome = await submitUpdate(otherCoach.coach.id, workoutUpdate(seeded.plan.id, movementId));

        expect(outcome).toMatchObject({ ok: false, status: 404 });
        expect((await planRow(seeded.plan.id)).title).toBe(seeded.plan.title);
    });

    it("rejects a workout plan with completed session history", async () => {
        const seeded = await seedPlan();
        await db.insert(planSessionHistory).values({
            planId: seeded.plan.id,
            sessionId: seeded.sessions[0].session.id,
        });

        const movementId = seeded.sessions[0].movements[0].movementId;
        const outcome = await submitUpdate(seeded.coach.coach.id, workoutUpdate(seeded.plan.id, movementId));

        expect(outcome.ok).toBe(false);
        expect((await planRow(seeded.plan.id)).title).toBe(seeded.plan.title);

        const sessions = await db.select().from(planSession).where(eq(planSession.planId, seeded.plan.id));
        expect(sessions).toHaveLength(2);
    });

    it("rejects a workout plan with an in-progress movement", async () => {
        const seeded = await seedPlan();
        await db
            .update(planMovement)
            .set({ status: "in_progress", startedAt: new Date() })
            .where(eq(planMovement.id, seeded.sessions[0].movements[0].id));

        const movementId = seeded.sessions[0].movements[0].movementId;
        const outcome = await submitUpdate(seeded.coach.coach.id, workoutUpdate(seeded.plan.id, movementId));

        expect(outcome.ok).toBe(false);
        expect((await planRow(seeded.plan.id)).title).toBe(seeded.plan.title);
    });

    it("rejects a workout plan whose session has a start date", async () => {
        const seeded = await seedPlan();
        await db.update(planSession).set({ startDate: new Date() }).where(eq(planSession.id, seeded.sessions[1].session.id));

        const movementId = seeded.sessions[0].movements[0].movementId;
        const outcome = await submitUpdate(seeded.coach.coach.id, workoutUpdate(seeded.plan.id, movementId));

        expect(outcome.ok).toBe(false);
        expect((await planRow(seeded.plan.id)).title).toBe(seeded.plan.title);
    });

    it("rejects completed and ended workout plans", async () => {
        const seeded = await seedPlan();
        const movementId = seeded.sessions[0].movements[0].movementId;

        await db.update(plan).set({ completedAt: new Date() }).where(eq(plan.id, seeded.plan.id));

        const completed = await submitUpdate(seeded.coach.coach.id, workoutUpdate(seeded.plan.id, movementId));
        expect(completed.ok).toBe(false);

        await db.update(plan).set({ completedAt: null, endedReason: "trainee_left" }).where(eq(plan.id, seeded.plan.id));

        const ended = await submitUpdate(seeded.coach.coach.id, workoutUpdate(seeded.plan.id, movementId));
        expect(ended.ok).toBe(false);
        expect((await planRow(seeded.plan.id)).title).toBe(seeded.plan.title);
    });

    it("rejects a workout update without sessions", async () => {
        const seeded = await seedPlan();

        const outcome = await submitUpdate(seeded.coach.coach.id, {
            planId: seeded.plan.id,
            plan: { title: "ویرایش‌شده", duration: 6 },
            sessions: [],
            meals: [],
        });

        expect(outcome.ok).toBe(false);
        expect((await planRow(seeded.plan.id)).title).toBe(seeded.plan.title);
    });

    it("rejects movements from another coach's library", async () => {
        const seeded = await seedPlan();
        const otherCoach = await createTestCoach(db);
        const foreign = await createTestMovement(db, otherCoach.coach.id, { name: "حرکت خارجی" });

        const outcome = await submitUpdate(seeded.coach.coach.id, workoutUpdate(seeded.plan.id, foreign.id));

        expect(outcome.ok).toBe(false);
        expect((await planRow(seeded.plan.id)).title).toBe(seeded.plan.title);
    });

    it("edits an active diet plan by replacing its meals", async () => {
        const seeded = await seedDietPlan();

        const outcome = await submitUpdate(seeded.coach.coach.id, {
            planId: seeded.plan.id,
            plan: { title: "رژیم جدید", duration: 4 },
            sessions: [],
            meals: [{ dayOfWeek: 3, name: "شام", description: "سالاد", calories: 250 }],
        });

        expect(outcome).toMatchObject({ ok: true, planId: seeded.plan.id });
        expect(await planRow(seeded.plan.id)).toMatchObject({
            title: "رژیم جدید",
            duration: 4,
            type: "diet",
        });

        const meals = await db.select().from(planMeal).where(eq(planMeal.planId, seeded.plan.id)).orderBy(planMeal.dayOfWeek);
        expect(meals).toHaveLength(1);
        expect(meals[0]).toMatchObject({
            dayOfWeek: 3,
            name: "شام",
            description: "سالاد",
            calories: 250,
        });
    });

    it("rejects editing a completed diet plan", async () => {
        const seeded = await seedDietPlan();
        await db.update(plan).set({ completedAt: new Date() }).where(eq(plan.id, seeded.plan.id));

        const outcome = await submitUpdate(seeded.coach.coach.id, {
            planId: seeded.plan.id,
            plan: { title: "رژیم جدید", duration: 4 },
            sessions: [],
            meals: [{ dayOfWeek: 1, name: "صبحانه", calories: 100 }],
        });

        expect(outcome.ok).toBe(false);
        expect((await planRow(seeded.plan.id)).title).toBe("رژیم قبلی");
    });
});
