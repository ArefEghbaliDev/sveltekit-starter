import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { coach, coachTraineeRequest, plan, planRequest, trainee } from "@fitness/db";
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
import { asUser } from "../../../testing/harness.ts";
import {
    disconnectFromCoachFn,
    findCoachByCode,
    getCoachesByCity,
    getMyCoachFn,
    getMyCoachRequest,
    submitCoachRequest,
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

describe("findCoachByCode", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => findCoachByCode({ code: "abcdef" }), "POST")).rejects.toMatchObject({ status: 401 });
    });

    it("rejects a short code", async () => {
        const trainee = await createTestTrainee(db);

        await expect(asUser({ id: trainee.trainee.id }, () => findCoachByCode({ code: "abc" }), "POST")).rejects.toMatchObject({
            status: 400,
        });
    });

    it("returns the coach for a known code, case-insensitively", async () => {
        const seededCoach = await createTestCoach(db, { name: "مربی علی", city: "شیراز" });
        const trainee = await createTestTrainee(db);

        const result = await asUser(
            { id: trainee.trainee.id },
            () => findCoachByCode({ code: seededCoach.coach.code.toUpperCase() }),
            "POST",
        );

        expect(result).toMatchObject({
            id: seededCoach.coach.id,
            name: "مربی علی",
            city: "شیراز",
        });
    });

    it("returns 404 for an unknown code", async () => {
        const trainee = await createTestTrainee(db);

        await expect(asUser({ id: trainee.trainee.id }, () => findCoachByCode({ code: "zzzzzz" }), "POST")).rejects.toMatchObject(
            { status: 404 },
        );
    });
});

describe("submitCoachRequest", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => submitCoachRequest({ coachId: "x" }), "POST")).rejects.toMatchObject({ status: 401 });
    });

    it("creates one pending request", async () => {
        const seededCoach = await createTestCoach(db);
        const trainee = await createTestTrainee(db);
        const user = { id: trainee.trainee.id };

        await asUser(user, () => submitCoachRequest({ coachId: seededCoach.coach.id }), "POST");

        const rows = await db.select().from(coachTraineeRequest).where(eq(coachTraineeRequest.traineeId, trainee.trainee.id));
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            coachId: seededCoach.coach.id,
            status: "pending",
        });

        const mine = await asUser(user, () => getMyCoachRequest());
        expect(mine).toMatchObject({
            coachId: seededCoach.coach.id,
            status: "pending",
            coachName: seededCoach.user.name,
        });
    });

    it("rejects a coach that does not exist", async () => {
        const trainee = await createTestTrainee(db);

        await expect(
            asUser({ id: trainee.trainee.id }, () => submitCoachRequest({ coachId: crypto.randomUUID() }), "POST"),
        ).rejects.toMatchObject({ status: 404 });
    });

    it("rejects a trainee that already has a coach", async () => {
        const seededCoach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: seededCoach.coach.id });

        await expect(
            asUser({ id: trainee.trainee.id }, () => submitCoachRequest({ coachId: otherCoach.coach.id }), "POST"),
        ).rejects.toMatchObject({ status: 409 });
    });

    it("rejects a duplicate pending request", async () => {
        const seededCoach = await createTestCoach(db);
        const trainee = await createTestTrainee(db);
        const user = { id: trainee.trainee.id };

        await asUser(user, () => submitCoachRequest({ coachId: seededCoach.coach.id }), "POST");

        await expect(asUser(user, () => submitCoachRequest({ coachId: seededCoach.coach.id }), "POST")).rejects.toMatchObject({
            status: 409,
        });
    });

    it("allows only one pending request across coaches", async () => {
        const firstCoach = await createTestCoach(db);
        const secondCoach = await createTestCoach(db);
        const trainee = await createTestTrainee(db);
        const user = { id: trainee.trainee.id };

        await asUser(user, () => submitCoachRequest({ coachId: firstCoach.coach.id }), "POST");

        await expect(asUser(user, () => submitCoachRequest({ coachId: secondCoach.coach.id }), "POST")).rejects.toMatchObject({
            status: 409,
        });
    });
});

describe("getMyCoachRequest", () => {
    it("returns null without a request", async () => {
        const trainee = await createTestTrainee(db);

        await expect(asUser({ id: trainee.trainee.id }, () => getMyCoachRequest())).resolves.toBe(null);
    });

    it("returns the newest request only for its owner", async () => {
        const seededCoach = await createTestCoach(db);
        const trainee = await createTestTrainee(db);
        await createTestConnectionRequest(db, {
            coachId: seededCoach.coach.id,
            traineeId: trainee.trainee.id,
        });

        const other = await createTestTrainee(db);
        await expect(asUser({ id: other.trainee.id }, () => getMyCoachRequest())).resolves.toBe(null);
    });
});

describe("disconnectFromCoachFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => disconnectFromCoachFn(), "POST")).rejects.toMatchObject({
            status: 401,
        });
    });

    it("rejects when the trainee has no coach", async () => {
        const traineeSeed = await createTestTrainee(db);

        await expect(asUser({ id: traineeSeed.trainee.id }, () => disconnectFromCoachFn(), "POST")).rejects.toMatchObject({
            status: 400,
        });
    });

    it("leaves the coach, ends the active plan, and clears suspension", async () => {
        const seededCoach = await createTestCoach(db);
        const traineeSeed = await createTestTrainee(db, {
            coachId: seededCoach.coach.id,
            isSuspended: true,
            suspensionReason: "عدم پرداخت",
        });
        const user = { id: traineeSeed.trainee.id };

        const accepted = await createTestConnectionRequest(db, {
            coachId: seededCoach.coach.id,
            traineeId: traineeSeed.trainee.id,
        });
        await db.update(coachTraineeRequest).set({ status: "accepted" }).where(eq(coachTraineeRequest.id, accepted.id));

        const movement = await createTestMovement(db, seededCoach.coach.id);
        const { plan: activePlan } = await createTestWorkoutPlan(db, {
            coachId: seededCoach.coach.id,
            traineeId: traineeSeed.trainee.id,
            sessions: [{ name: "جلسه", movements: [{ movementId: movement.id }] }],
        });
        const pending = await createTestPlanRequest(db, {
            coachId: seededCoach.coach.id,
            traineeId: traineeSeed.trainee.id,
        });

        await expect(asUser(user, () => getMyCoachRequest())).resolves.toMatchObject({
            status: "accepted",
        });

        await asUser(user, () => disconnectFromCoachFn(), "POST");

        const [traineeRow] = await db.select().from(trainee).where(eq(trainee.id, traineeSeed.trainee.id));
        expect(traineeRow.coachId).toBeNull();
        expect(traineeRow.is_suspended).toBe(false);
        expect(traineeRow.suspension_reason).toBeNull();

        const [planRow] = await db.select().from(plan).where(eq(plan.id, activePlan.id));
        expect(planRow.completedAt).not.toBeNull();
        expect(planRow.endedReason).toBe("trainee_left");

        const [requestRow] = await db.select().from(planRequest).where(eq(planRequest.id, pending.id));
        expect(requestRow.status).toBe("rejected");

        // No current coach, and the stale accepted request no longer shows.
        await expect(asUser(user, () => getMyCoachFn())).resolves.toBe(null);
        await expect(asUser(user, () => getMyCoachRequest())).resolves.toBe(null);

        // A second disconnect is an error, not a silent success.
        await expect(asUser(user, () => disconnectFromCoachFn(), "POST")).rejects.toMatchObject({
            status: 400,
        });
    });
});

describe("getMyCoachFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getMyCoachFn())).rejects.toMatchObject({ status: 401 });
    });

    it("returns null when the trainee has no coach", async () => {
        const trainee = await createTestTrainee(db);

        await expect(asUser({ id: trainee.trainee.id }, () => getMyCoachFn())).resolves.toBe(null);
    });

    it("returns only the trainee's own coach", async () => {
        const seededCoach = await createTestCoach(db, { name: "مربی علی", city: "شیراز" });
        await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: seededCoach.coach.id });
        const other = await createTestTrainee(db);

        await expect(asUser({ id: trainee.trainee.id }, () => getMyCoachFn())).resolves.toMatchObject({
            id: seededCoach.coach.id,
            name: "مربی علی",
            city: "شیراز",
        });
        await expect(asUser({ id: other.trainee.id }, () => getMyCoachFn())).resolves.toBe(null);
    });

    it("returns the connected coach's contact details", async () => {
        const seededCoach = await createTestCoach(db, { phoneNumber: "+989123456789" });
        await db
            .update(coach)
            .set({ telegramUsername: "mycoach", whatsappPhone: "989123456789" })
            .where(eq(coach.id, seededCoach.coach.id));
        const trainee = await createTestTrainee(db, { coachId: seededCoach.coach.id });

        await expect(asUser({ id: trainee.trainee.id }, () => getMyCoachFn())).resolves.toMatchObject({
            phoneNumber: "+989123456789",
            telegramUsername: "mycoach",
            whatsappPhone: "989123456789",
        });
    });
});

describe("getCoachesByCity", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getCoachesByCity({ city: "تهران" }))).rejects.toMatchObject({ status: 401 });
    });

    it("lists only onboarded coaches, filtered by city", async () => {
        const tehran = await createTestCoach(db, { city: "تهران", isOnboarded: true });
        await createTestCoach(db, { city: "شیراز", isOnboarded: true });
        await createTestCoach(db, { city: "تهران", isOnboarded: false });
        const trainee = await createTestTrainee(db);

        const all = await asUser({ id: trainee.trainee.id }, () => getCoachesByCity({}));
        expect(all).toHaveLength(2);

        const filtered = await asUser({ id: trainee.trainee.id }, () => getCoachesByCity({ city: "تهران" }));
        expect(filtered.map((row) => row.id)).toEqual([tehran.coach.id]);
    });

    it("does not expose contact details in search results", async () => {
        const seededCoach = await createTestCoach(db, {
            isOnboarded: true,
            phoneNumber: "+989123456789",
        });
        await db
            .update(coach)
            .set({ telegramUsername: "mycoach", whatsappPhone: "989123456789" })
            .where(eq(coach.id, seededCoach.coach.id));
        const trainee = await createTestTrainee(db);

        const rows = await asUser({ id: trainee.trainee.id }, () => getCoachesByCity({}));
        expect(rows[0]).not.toHaveProperty("phoneNumber");
        expect(rows[0]).not.toHaveProperty("telegramUsername");
        expect(rows[0]).not.toHaveProperty("whatsappPhone");

        const byCode = await asUser({ id: trainee.trainee.id }, () => findCoachByCode({ code: seededCoach.coach.code }), "POST");
        expect(byCode).not.toHaveProperty("phoneNumber");
        expect(byCode).not.toHaveProperty("telegramUsername");
        expect(byCode).not.toHaveProperty("whatsappPhone");
    });
});

async function createCompletedPlan(coachId: string, traineeId: string) {
    const { plan: created } = await createTestWorkoutPlan(db, {
        coachId,
        traineeId,
        sessions: [],
    });

    await db.update(plan).set({ completedAt: new Date() }).where(eq(plan.id, created.id));
}

async function createEligibleCoach(
    overrides: {
        name?: string;
        city?: string;
        traineeCount?: number;
        completedPlans?: number;
    } = {},
) {
    const seededCoach = await createTestCoach(db, {
        name: overrides.name,
        city: overrides.city,
    });
    const trainees = [];

    for (let index = 0; index < (overrides.traineeCount ?? 3); index += 1) {
        trainees.push(await createTestTrainee(db, { coachId: seededCoach.coach.id }));
    }

    for (let index = 0; index < (overrides.completedPlans ?? 1); index += 1) {
        await createCompletedPlan(seededCoach.coach.id, trainees[0]!.trainee.id);
    }

    return { ...seededCoach, trainees };
}

describe("coach ranks", () => {
    it("returns no ranks when fewer than ten coaches are eligible", async () => {
        for (let index = 0; index < 9; index += 1) {
            await createEligibleCoach({ city: "رشت" });
        }

        const oneTrainee = await createTestCoach(db, { city: "رشت" });
        const oneTraineeRow = await createTestTrainee(db, { coachId: oneTrainee.coach.id });
        await createCompletedPlan(oneTrainee.coach.id, oneTraineeRow.trainee.id);

        const viewer = await createTestTrainee(db);
        const rows = await asUser({ id: viewer.trainee.id }, () => getCoachesByCity({ city: "رشت" }));

        expect(rows).toHaveLength(10);
        expect(rows.map((row) => row.rank)).toEqual(Array(rows.length).fill(null));
    });

    it("orders eligible coaches by completed plans, then trainee count", async () => {
        const first = await createEligibleCoach({
            city: "رشت",
            traineeCount: 3,
            completedPlans: 2,
        });
        const second = await createEligibleCoach({
            city: "رشت",
            traineeCount: 5,
            completedPlans: 1,
        });
        const third = await createEligibleCoach({
            city: "رشت",
            traineeCount: 4,
            completedPlans: 1,
        });

        for (let index = 0; index < 7; index += 1) {
            await createEligibleCoach({ city: "رشت" });
        }

        const viewer = await createTestTrainee(db);
        const rows = await asUser({ id: viewer.trainee.id }, () => getCoachesByCity({ city: "رشت" }));

        expect(rows.slice(0, 3).map((row) => row.id)).toEqual([first.coach.id, second.coach.id, third.coach.id]);
        expect(rows.map((row) => row.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });

    it("leaves coaches without three trainees or a completed plan unranked", async () => {
        for (let index = 0; index < 10; index += 1) {
            await createEligibleCoach({ city: "تهران" });
        }

        const oneTrainee = await createTestCoach(db, { city: "شیراز" });
        const oneTraineeRow = await createTestTrainee(db, { coachId: oneTrainee.coach.id });
        await createCompletedPlan(oneTrainee.coach.id, oneTraineeRow.trainee.id);

        const noPlans = await createEligibleCoach({ city: "شیراز", completedPlans: 0 });

        const viewer = await createTestTrainee(db);
        const rows = await asUser({ id: viewer.trainee.id }, () => getCoachesByCity({ city: "شیراز" }));

        expect(new Set(rows.map((row) => row.id))).toEqual(new Set([oneTrainee.coach.id, noPlans.coach.id]));
        expect(rows.map((row) => row.rank)).toEqual([null, null]);
    });

    it("returns the rank on the trainee's coach card", async () => {
        const top = await createEligibleCoach({ completedPlans: 2 });
        const other = await createEligibleCoach({ traineeCount: 4, completedPlans: 1 });

        for (let index = 0; index < 8; index += 1) {
            await createEligibleCoach();
        }

        await expect(asUser({ id: top.trainees[0]!.trainee.id }, () => getMyCoachFn())).resolves.toMatchObject({
            id: top.coach.id,
            rank: 1,
        });

        await expect(asUser({ id: other.trainees[0]!.trainee.id }, () => getMyCoachFn())).resolves.toMatchObject({
            id: other.coach.id,
            rank: 2,
        });
    });
});
