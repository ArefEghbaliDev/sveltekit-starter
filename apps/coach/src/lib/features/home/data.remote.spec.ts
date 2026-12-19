import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { COACH_PLAN_PROGRESS_CHANGED_CHANNEL, notifyChanged, planSessionHistory } from "@fitness/db";
import {
    createTestCoach,
    createTestDb,
    createTestMovement,
    createTestTrainee,
    createTestWorkoutPlan,
    prepareTestDatabase,
    resetTestDatabase,
} from "@fitness/db/testing";
import { asUser, nextLiveValue, openLiveStream } from "../../../testing/harness.ts";
import { getOverviewStats, getRecentPlansFn } from "./data.remote.ts";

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

describe("subscription guard", () => {
    it("rejects protected queries when the coach's subscription is not active", async () => {
        const coach = await createTestCoach(db);

        await expect(asUser({ id: coach.coach.id }, () => getRecentPlansFn(), "GET", false)).rejects.toMatchObject({
            status: 403,
        });
    });
});

describe("getOverviewStats", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getOverviewStats())).rejects.toMatchObject({
            status: 401,
        });
    });

    it("live-yields updated adherence after the trainee completes the session", async () => {
        const coach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
        const movement = await createTestMovement(db, coach.coach.id);
        const { plan, sessions } = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: trainee.trainee.id,
            duration: 1,
            sessions: [{ name: "جلسه", movements: [{ movementId: movement.id }] }],
        });

        const { iterator, abort } = openLiveStream<Awaited<ReturnType<typeof getOverviewStats>>>(getOverviewStats, {
            id: coach.coach.id,
        });

        try {
            const first = await iterator.next();
            if (first.done) throw new Error("live stream ended unexpectedly");
            expect(first.value.adherence).toEqual({ followed: 0, total: 1, percent: 0 });

            await db.insert(planSessionHistory).values({
                planId: plan.id,
                sessionId: sessions[0].session.id,
                completedAt: new Date(),
                durationSec: 600,
                archived: false,
            });

            const second = await nextLiveValue(iterator, () =>
                notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, coach.coach.id),
            );
            expect(second.adherence).toEqual({ followed: 1, total: 1, percent: 100 });
        } finally {
            abort();
        }
    }, 15_000);
});
