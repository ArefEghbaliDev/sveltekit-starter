import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    coachTraineeRequest,
    notifyChanged,
    plan,
    planMovement,
    planRequest,
    trainee,
} from "@fitness/db";
import {
    createTestCoach,
    createTestConnectionRequest,
    createTestDb,
    createTestMovement,
    createTestPlanRequest,
    createTestTrainee,
    createTestWorkoutPlan,
    prepareTestDatabase,
    resetTestDatabase,
} from "@fitness/db/testing";
import { asUser, nextLiveValue, openLiveStream } from "../../../testing/harness.ts";
import {
    acceptTraineeRequest,
    getPlanRequestsForTraineeFn,
    getTraineeDetailFn,
    getTraineesFn,
    rejectTraineeRequest,
    removeTraineeFn,
    suspendTraineeFn,
    unbanTraineeFn,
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

describe("getTraineesFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getTraineesFn())).rejects.toMatchObject({ status: 401 });
    });

    it("returns only the coach's trainees with request counts and current plan", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const mine = await createTestTrainee(db, {
            coachId: coach.coach.id,
            name: "ورزشکار من",
        });
        await createTestTrainee(db, { coachId: otherCoach.coach.id });

        const movement = await createTestMovement(db, coach.coach.id);
        const { plan } = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: mine.trainee.id,
            sessions: [{ name: "جلسه", movements: [{ movementId: movement.id }] }],
        });
        await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: mine.trainee.id,
        });

        const rows = await asUser({ id: coach.coach.id }, () => getTraineesFn());

        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            id: mine.trainee.id,
            name: "ورزشکار من",
            pendingRequests: 1,
        });
        expect(rows[0].currentPlan).toMatchObject({ id: plan.id });
    });

    it("live-yields updated reached sessions after a progress notification", async () => {
        const coach = await createTestCoach(db);
        const mine = await createTestTrainee(db, { coachId: coach.coach.id });
        const movement = await createTestMovement(db, coach.coach.id);
        const { sessions } = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: mine.trainee.id,
            sessions: [{ name: "جلسه", movements: [{ movementId: movement.id }] }],
        });

        const { iterator, abort } = openLiveStream<Awaited<ReturnType<typeof getTraineesFn>>>(getTraineesFn, {
            id: coach.coach.id,
        });

        try {
            const first = await iterator.next();
            if (first.done) throw new Error("live stream ended unexpectedly");
            expect(first.value[0].currentPlan?.progress).toMatchObject({
                totalSessions: 1,
                reachedSessions: 0,
            });

            await db
                .update(planMovement)
                .set({ status: "in_progress" })
                .where(eq(planMovement.sessionId, sessions[0].session.id));

            const second = await nextLiveValue(iterator, () =>
                notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, coach.coach.id),
            );
            expect(second[0].currentPlan?.progress).toMatchObject({
                totalSessions: 1,
                reachedSessions: 1,
            });
        } finally {
            abort();
        }
    }, 15_000);
});

describe("acceptTraineeRequest", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => acceptTraineeRequest({ traineeId: "x" }), "POST")).rejects.toMatchObject({ status: 401 });
    });

    it("links the trainee and marks the request accepted", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db);
        const request = await createTestConnectionRequest(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
        });

        await asUser({ id: coach.coach.id }, () => acceptTraineeRequest({ traineeId: seeded.trainee.id }), "POST");

        const [traineeRow] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(traineeRow.coachId).toBe(coach.coach.id);

        const [requestRow] = await db.select().from(coachTraineeRequest).where(eq(coachTraineeRequest.id, request.id));
        expect(requestRow.status).toBe("accepted");
    });

    it("404s without a pending request", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db);

        await expect(
            asUser({ id: coach.coach.id }, () => acceptTraineeRequest({ traineeId: seeded.trainee.id }), "POST"),
        ).rejects.toMatchObject({ status: 404 });
    });

    it("409s when the trainee is already connected to another coach", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: otherCoach.coach.id });
        await createTestConnectionRequest(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
        });

        await expect(
            asUser({ id: coach.coach.id }, () => acceptTraineeRequest({ traineeId: seeded.trainee.id }), "POST"),
        ).rejects.toMatchObject({ status: 409 });
    });
});

describe("rejectTraineeRequest", () => {
    it("marks the request rejected and leaves the trainee unlinked", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db);
        const request = await createTestConnectionRequest(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
        });

        await asUser({ id: coach.coach.id }, () => rejectTraineeRequest({ traineeId: seeded.trainee.id }), "POST");

        const [requestRow] = await db.select().from(coachTraineeRequest).where(eq(coachTraineeRequest.id, request.id));
        expect(requestRow.status).toBe("rejected");

        const [traineeRow] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(traineeRow.coachId).toBeNull();
    });
});

describe("suspendTraineeFn / unbanTraineeFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(
            asUser(
                null,
                () =>
                    suspendTraineeFn({
                        traineeId: "x",
                        reason: "دلیل تستی که باید بیشتر از سی کاراکتر باشد",
                    }),
                "POST",
            ),
        ).rejects.toMatchObject({ status: 401 });
    });

    it("suspends and unbans one of the coach's trainees", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: coach.coach.id });
        const user = { id: coach.coach.id };

        await asUser(
            user,
            () =>
                suspendTraineeFn({
                    traineeId: seeded.trainee.id,
                    reason: "عدم پرداخت شهریه ماه جاری توسط ورزشکار",
                }),
            "POST",
        );

        let [row] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(row.is_suspended).toBe(true);
        expect(row.suspension_reason).toBe("عدم پرداخت شهریه ماه جاری توسط ورزشکار");

        await asUser(user, () => unbanTraineeFn({ traineeId: seeded.trainee.id }), "POST");

        [row] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(row.is_suspended).toBe(false);
        expect(row.suspension_reason).toBeNull();
    });

    it("refuses to suspend another coach's trainee", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: otherCoach.coach.id });

        await expect(
            asUser(
                { id: coach.coach.id },
                () =>
                    suspendTraineeFn({
                        traineeId: seeded.trainee.id,
                        reason: "دلیل تستی که باید بیشتر از سی کاراکتر باشد",
                    }),
                "POST",
            ),
        ).rejects.toMatchObject({ status: 400 });
    });
});

describe("removeTraineeFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => removeTraineeFn({ traineeId: "x" }), "POST")).rejects.toMatchObject({ status: 401 });
    });

    it("disconnects, clears suspension, ends the active plan, and rejects the pending request", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, {
            coachId: coach.coach.id,
            isSuspended: true,
            suspensionReason: "عدم پرداخت شهریه ماه جاری توسط ورزشکار",
        });
        const movement = await createTestMovement(db, coach.coach.id);
        const { plan: activePlan } = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
            sessions: [{ name: "جلسه", movements: [{ movementId: movement.id }] }],
        });
        const pending = await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
        });
        const user = { id: coach.coach.id };

        await asUser(user, () => removeTraineeFn({ traineeId: seeded.trainee.id }), "POST");

        const [traineeRow] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(traineeRow.coachId).toBeNull();
        expect(traineeRow.is_suspended).toBe(false);
        expect(traineeRow.suspension_reason).toBeNull();

        const [planRow] = await db.select().from(plan).where(eq(plan.id, activePlan.id));
        expect(planRow.completedAt).not.toBeNull();
        expect(planRow.endedReason).toBe("coach_removed");

        const [requestRow] = await db.select().from(planRequest).where(eq(planRequest.id, pending.id));
        expect(requestRow.status).toBe("rejected");

        // The coach no longer sees the trainee, and a repeat removal fails.
        await expect(asUser(user, () => getTraineeDetailFn({ traineeId: seeded.trainee.id }))).resolves.toBeNull();
        await expect(asUser(user, () => removeTraineeFn({ traineeId: seeded.trainee.id }), "POST")).rejects.toMatchObject({
            status: 400,
        });
    });

    it("refuses to remove another coach's trainee", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: otherCoach.coach.id });

        await expect(
            asUser({ id: coach.coach.id }, () => removeTraineeFn({ traineeId: seeded.trainee.id }), "POST"),
        ).rejects.toMatchObject({ status: 400 });

        const [traineeRow] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(traineeRow.coachId).toBe(otherCoach.coach.id);
    });

    it("puts a disconnect-ended newest plan in history, not current", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: coach.coach.id });
        const movement = await createTestMovement(db, coach.coach.id);
        const { plan: activePlan } = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
            sessions: [{ name: "جلسه فعال", movements: [{ movementId: movement.id }] }],
        });
        const { plan: endedPlan } = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
            sessions: [{ name: "جلسه پایان‌یافته", movements: [{ movementId: movement.id }] }],
        });
        await db.update(plan).set({ completedAt: new Date(), endedReason: "coach_removed" }).where(eq(plan.id, endedPlan.id));

        const result = await asUser({ id: coach.coach.id }, () => getTraineeDetailFn({ traineeId: seeded.trainee.id }));

        expect(result?.currentPlan?.id).toBe(activePlan.id);
        expect(result?.history.map((item) => item.id)).toContain(endedPlan.id);
    });

    it("does not show a previous coach's plan as the new coach's current plan", async () => {
        const coach = await createTestCoach(db);
        const previousCoach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: coach.coach.id });
        const movement = await createTestMovement(db, previousCoach.coach.id);
        await createTestWorkoutPlan(db, {
            coachId: previousCoach.coach.id,
            traineeId: seeded.trainee.id,
            sessions: [{ name: "جلسه", movements: [{ movementId: movement.id }] }],
        });

        const rows = await asUser({ id: coach.coach.id }, () => getTraineesFn());

        expect(rows).toHaveLength(1);
        expect(rows[0]?.currentPlan).toBeNull();
    });
});

describe("getTraineeDetailFn", () => {
    it("returns the coach's trainee with plans", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: coach.coach.id });
        const movement = await createTestMovement(db, coach.coach.id);
        const { plan } = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
            sessions: [{ name: "جلسه", movements: [{ movementId: movement.id }] }],
        });

        const result = await asUser({ id: coach.coach.id }, () => getTraineeDetailFn({ traineeId: seeded.trainee.id }));

        expect(result?.trainee.id).toBe(seeded.trainee.id);
        expect(result?.currentPlan?.id).toBe(plan.id);
        expect(result?.history).toEqual([]);
    });

    it("live-yields the suspension change made through suspendTraineeFn", async () => {
        const coach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: coach.coach.id });
        const user = { id: coach.coach.id };

        const { iterator, abort } = openLiveStream<Awaited<ReturnType<typeof getTraineeDetailFn>>>(getTraineeDetailFn, user, [
            { traineeId: seeded.trainee.id },
        ]);

        try {
            const first = await iterator.next();
            if (first.done) throw new Error("live stream ended unexpectedly");
            expect(first.value?.trainee.is_suspended).toBe(false);

            await asUser(
                user,
                () =>
                    suspendTraineeFn({
                        traineeId: seeded.trainee.id,
                        reason: "عدم پرداخت شهریه ماه جاری توسط ورزشکار",
                    }),
                "POST",
            );

            const second = await nextLiveValue(iterator, () =>
                notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, coach.coach.id),
            );
            expect(second?.trainee.is_suspended).toBe(true);
        } finally {
            abort();
        }
    }, 15_000);

    it("returns null for another coach's trainee", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: otherCoach.coach.id });

        await expect(
            asUser({ id: coach.coach.id }, () => getTraineeDetailFn({ traineeId: seeded.trainee.id })),
        ).resolves.toBeNull();
    });
});

describe("getPlanRequestsForTraineeFn", () => {
    it("returns the trainee's requests only to their coach", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const seeded = await createTestTrainee(db, { coachId: coach.coach.id });
        const request = await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: seeded.trainee.id,
        });

        const mine = await asUser({ id: coach.coach.id }, () => getPlanRequestsForTraineeFn(seeded.trainee.id));
        expect(mine.map((row) => row.id)).toEqual([request.id]);

        const others = await asUser({ id: otherCoach.coach.id }, () => getPlanRequestsForTraineeFn(seeded.trainee.id));
        expect(others).toEqual([]);
    });
});
