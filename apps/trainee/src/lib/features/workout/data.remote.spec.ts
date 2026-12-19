import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { and, count, eq } from "drizzle-orm";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    notifyChanged,
    plan,
    planMovement,
    planSession,
    planSessionHistory,
    subscribeToChanged,
} from "@fitness/db";
import {
    createTestCoach,
    createTestDb,
    createTestMovement,
    createTestTrainee,
    createTestWorkoutPlan,
    prepareTestDatabase,
    resetTestDatabase,
    subscriptionWokeWithin,
    waitForSubscriptionWake,
} from "@fitness/db/testing";
import { asUser, type TestUser } from "../../../testing/harness.ts";
import { completeMovement, getActiveWorkoutFn, getWorkoutMovementFn, startMovement } from "./data.remote.ts";

const { db, close } = createTestDb();

const start = (user: TestUser | null, movementId: string) => asUser(user, () => startMovement({ movementId }), "POST");
const complete = (user: TestUser | null, movementId: string) => asUser(user, () => completeMovement({ movementId }), "POST");

beforeAll(async () => {
    await prepareTestDatabase();
});

beforeEach(async () => {
    await resetTestDatabase();
});

afterAll(async () => {
    await close();
});

async function seedWorkoutPlan(duration = 1) {
    const coach = await createTestCoach(db);
    const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
    const first = await createTestMovement(db, coach.coach.id, { name: "پرس سینه" });
    const second = await createTestMovement(db, coach.coach.id, { name: "اسکات" });

    const { plan: planRow, sessions } = await createTestWorkoutPlan(db, {
        coachId: coach.coach.id,
        traineeId: trainee.trainee.id,
        duration,
        sessions: [
            {
                name: "جلسه اول",
                movements: [{ movementId: first.id }, { movementId: second.id }],
            },
        ],
    });

    return {
        trainee,
        plan: planRow,
        session: sessions[0].session,
        movements: sessions[0].movements,
    };
}

describe("getActiveWorkoutFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getActiveWorkoutFn())).rejects.toMatchObject({
            status: 401,
        });
    });

    it("returns no_plan when the trainee has no workout plan", async () => {
        const trainee = await createTestTrainee(db);

        await expect(asUser({ id: trainee.trainee.id }, () => getActiveWorkoutFn())).resolves.toEqual({ state: "no_plan" });
    });

    it("returns the current session with its movements and CTA", async () => {
        const seeded = await seedWorkoutPlan();

        const result = await asUser({ id: seeded.trainee.trainee.id }, () => getActiveWorkoutFn());

        if (result.state !== "active") throw new Error(`unexpected state ${result.state}`);
        expect(result.session.id).toBe(seeded.session.id);
        expect(result.session.weekNumber).toBe(1);
        expect(result.movements.map((item) => item.status)).toEqual(["not_started", "not_started"]);
        expect(result.cta.href).toBe(`/workout/${seeded.movements[0].id}`);
        expect(result.completion).toMatchObject({
            sessionsPerWeek: 1,
            completedCount: 0,
            totalCompletionsNeeded: 1,
            isPlanComplete: false,
        });
    });
});

describe("startMovement", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(start(null, crypto.randomUUID())).rejects.toMatchObject({ status: 401 });
    });

    it("starts the movement and the session", async () => {
        const seeded = await seedWorkoutPlan();
        const movementId = seeded.movements[0].id;

        const result = await start({ id: seeded.trainee.trainee.id }, movementId);

        expect(result.status).toBe("in_progress");
        expect(Number.isNaN(Date.parse(result.startedAt))).toBe(false);

        const [movementRow] = await db.select().from(planMovement).where(eq(planMovement.id, movementId));
        expect(movementRow.status).toBe("in_progress");
        expect(movementRow.startedAt).not.toBeNull();

        const [sessionRow] = await db.select().from(planSession).where(eq(planSession.id, seeded.session.id));
        expect(sessionRow.startDate).not.toBeNull();
    });

    it("is idempotent and keeps the original start time", async () => {
        const seeded = await seedWorkoutPlan();
        const movementId = seeded.movements[0].id;
        const user = { id: seeded.trainee.trainee.id };

        const first = await start(user, movementId);
        const second = await start(user, movementId);

        expect(second.startedAt).toBe(first.startedAt);
    });

    it("does not let another trainee start someone else's movement", async () => {
        const seeded = await seedWorkoutPlan();
        const other = await createTestTrainee(db);

        await expect(start({ id: other.trainee.id }, seeded.movements[0].id)).rejects.toMatchObject({ status: 404 });
    });
});

describe("completeMovement", () => {
    it("requires the movement to be started first", async () => {
        const seeded = await seedWorkoutPlan();

        await expect(complete({ id: seeded.trainee.trainee.id }, seeded.movements[0].id)).rejects.toMatchObject({ status: 400 });
    });

    it("completes a movement and points at the next one", async () => {
        const seeded = await seedWorkoutPlan();
        const [first, second] = seeded.movements;
        const user = { id: seeded.trainee.trainee.id };

        await start(user, first.id);
        const result = await complete(user, first.id);

        expect(result.sessionCompleted).toBe(false);
        expect(result.planCompleted).toBe(false);
        expect(result.nextMovementId).toBe(second.id);
        expect(result.durationSec).toBeGreaterThanOrEqual(0);

        const [row] = await db.select().from(planMovement).where(eq(planMovement.id, first.id));
        expect(row.status).toBe("completed");
        expect(row.completedAt).not.toBeNull();
    });

    it("completes the session, records history and resets it for next week", async () => {
        const seeded = await seedWorkoutPlan(1);
        const user = { id: seeded.trainee.trainee.id };

        await start(user, seeded.movements[0].id);
        const firstResult = await complete(user, seeded.movements[0].id);
        expect(firstResult.sessionCompleted).toBe(false);

        await start(user, seeded.movements[1].id);
        const result = await complete(user, seeded.movements[1].id);
        expect(result.sessionCompleted).toBe(true);
        expect(result.planCompleted).toBe(true);
        expect(result.nextMovementId).toBeNull();

        const [{ value: historyCount }] = await db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, seeded.plan.id), eq(planSessionHistory.archived, false)));
        expect(historyCount).toBe(1);

        const [sessionRow] = await db.select().from(planSession).where(eq(planSession.id, seeded.session.id));
        expect(sessionRow.startDate).toBeNull();

        const rows = await db.select().from(planMovement).where(eq(planMovement.sessionId, seeded.session.id));
        expect(rows.every((row) => row.status === "not_started")).toBe(true);

        const [planRow] = await db.select().from(plan).where(eq(plan.id, seeded.plan.id));
        expect(planRow.completedAt).not.toBeNull();
    });

    it("does not let another trainee complete someone else's movement", async () => {
        const seeded = await seedWorkoutPlan();
        const user = { id: seeded.trainee.trainee.id };
        await start(user, seeded.movements[0].id);

        const other = await createTestTrainee(db);

        await expect(complete({ id: other.trainee.id }, seeded.movements[0].id)).rejects.toMatchObject({ status: 404 });
    });
});

describe("getWorkoutMovementFn", () => {
    it("returns the movement details for the current session", async () => {
        const seeded = await seedWorkoutPlan();
        const movementId = seeded.movements[0].id;

        const result = await asUser({ id: seeded.trainee.trainee.id }, () => getWorkoutMovementFn({ movementId }));

        expect(result.movement.id).toBe(movementId);
        expect(result.movement.name).toBe("پرس سینه");
        expect(result.progress).toMatchObject({ completed: 0, total: 2, index: 1 });
        expect(result.nextMovement?.id).toBe(seeded.movements[1].id);
    });

    it("hides movements from another trainee", async () => {
        const seeded = await seedWorkoutPlan();
        const other = await createTestTrainee(db);

        await expect(
            asUser({ id: other.trainee.id }, () => getWorkoutMovementFn({ movementId: seeded.movements[0].id })),
        ).rejects.toMatchObject({ status: 404 });
    });
});

describe("coach progress notifications", () => {
    /**
     * Subscribes to the coach's progress channel and first absorbs the
     * cold-start LISTEN race with a dummy notification, so a later wake can
     * only come from the action under test.
     */
    async function withWarmedSubscription<T>(
        coachId: string,
        run: (subscription: ReturnType<typeof subscribeToChanged>) => Promise<T>,
    ): Promise<T> {
        const controller = new AbortController();
        const subscription = subscribeToChanged(coachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL], controller.signal);

        await waitForSubscriptionWake(subscription, {
            notify: () => notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, coachId),
        });

        try {
            return await run(subscription);
        } finally {
            controller.abort();
            subscription.close();
        }
    }

    it("notifies the coach when a movement is started", async () => {
        const seeded = await seedWorkoutPlan();

        await withWarmedSubscription(seeded.trainee.trainee.coachId!, async (subscription) => {
            await start({ id: seeded.trainee.trainee.id }, seeded.movements[0].id);

            await expect(waitForSubscriptionWake(subscription)).resolves.toBeUndefined();
        });
    }, 15_000);

    it("does not notify again when starting an already-started movement", async () => {
        const seeded = await seedWorkoutPlan();
        const user = { id: seeded.trainee.trainee.id };
        await start(user, seeded.movements[0].id);

        await withWarmedSubscription(seeded.trainee.trainee.coachId!, async (subscription) => {
            await start(user, seeded.movements[0].id);

            await expect(subscriptionWokeWithin(subscription, 800)).resolves.toBe(false);
        });
    }, 15_000);

    it("notifies the coach when a movement is completed", async () => {
        const seeded = await seedWorkoutPlan();
        const user = { id: seeded.trainee.trainee.id };
        await start(user, seeded.movements[0].id);

        await withWarmedSubscription(seeded.trainee.trainee.coachId!, async (subscription) => {
            await complete(user, seeded.movements[0].id);

            await expect(waitForSubscriptionWake(subscription)).resolves.toBeUndefined();
        });
    }, 15_000);

    it("notifies the coach when the last movement completes the session and plan", async () => {
        const seeded = await seedWorkoutPlan(1);
        const user = { id: seeded.trainee.trainee.id };
        await start(user, seeded.movements[0].id);
        await complete(user, seeded.movements[0].id);
        await start(user, seeded.movements[1].id);

        await withWarmedSubscription(seeded.trainee.trainee.coachId!, async (subscription) => {
            const result = await complete(user, seeded.movements[1].id);
            expect(result).toMatchObject({ sessionCompleted: true, planCompleted: true });

            await expect(waitForSubscriptionWake(subscription)).resolves.toBeUndefined();
        });
    }, 15_000);

    it("does not notify a different coach", async () => {
        const seeded = await seedWorkoutPlan();
        const otherCoach = await createTestCoach(db);
        const user = { id: seeded.trainee.trainee.id };
        await start(user, seeded.movements[0].id);

        await withWarmedSubscription(otherCoach.coach.id, async (subscription) => {
            await complete(user, seeded.movements[0].id);

            await expect(subscriptionWokeWithin(subscription, 800)).resolves.toBe(false);
        });
    }, 15_000);
});
