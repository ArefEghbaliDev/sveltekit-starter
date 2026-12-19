import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { disconnectTraineeFromCoach, getCoachRank } from "../src/index.ts";
import { movement, plan, planRequest, trainee } from "../src/schema.ts";
import {
    createTestCoach,
    createTestDb,
    createTestPlanRequest,
    createTestTrainee,
    createTestWorkoutPlan,
    prepareTestDatabase,
    resetTestDatabase,
    resolveTestDatabaseUrl,
} from "../src/testing.ts";

// Point DATABASE_URL at the db-package test database before any getDb() call
// (the disconnect helper notifies through the shared client).
resolveTestDatabaseUrl("db");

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

async function createDietPlan(coachId: string, traineeId: string) {
    const [row] = await db.insert(plan).values({ coachId, traineeId, title: "رژیم تست", type: "diet", duration: 2 }).returning();
    return row;
}

describe("disconnectTraineeFromCoach", () => {
    it("severs the link, clears suspension, ends active plans, and rejects pending requests", async () => {
        const coach = await createTestCoach(db);
        const traineeSeed = await createTestTrainee(db, {
            coachId: coach.coach.id,
            isSuspended: true,
            suspensionReason: "عدم پرداخت",
        });
        const movementRow = (await db.insert(movement).values({ coachId: coach.coach.id, name: "حرکت تست" }).returning())[0]!;
        const workout = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: traineeSeed.trainee.id,
            sessions: [{ name: "جلسه ۱", movements: [{ movementId: movementRow.id }] }],
        });
        const diet = await createDietPlan(coach.coach.id, traineeSeed.trainee.id);
        const pending = await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: traineeSeed.trainee.id,
        });

        const disconnected = await disconnectTraineeFromCoach(db, {
            traineeId: traineeSeed.trainee.id,
            coachId: coach.coach.id,
            endedReason: "coach_removed",
        });

        expect(disconnected).toBe(true);

        const [traineeRow] = await db.select().from(trainee).where(eq(trainee.id, traineeSeed.trainee.id));
        expect(traineeRow?.coachId).toBeNull();
        expect(traineeRow?.is_suspended).toBe(false);
        expect(traineeRow?.suspension_reason).toBeNull();

        for (const ended of [workout.plan, diet]) {
            const [row] = await db.select().from(plan).where(eq(plan.id, ended.id));
            expect(row?.completedAt).not.toBeNull();
            expect(row?.endedReason).toBe("coach_removed");
        }

        const [requestRow] = await db.select().from(planRequest).where(eq(planRequest.id, pending.id));
        expect(requestRow?.status).toBe("rejected");
    });

    it("records trainee_left and leaves other plans, requests, and trainees untouched", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const traineeSeed = await createTestTrainee(db, { coachId: coach.coach.id });
        const otherTrainee = await createTestTrainee(db, { coachId: coach.coach.id });

        const movementA = (await db.insert(movement).values({ coachId: coach.coach.id, name: "حرکت الف" }).returning())[0]!;
        const movementB = (await db.insert(movement).values({ coachId: otherCoach.coach.id, name: "حرکت ب" }).returning())[0]!;

        // A naturally completed plan of this coach: already ended, must stay untouched.
        const completed = await createTestWorkoutPlan(db, {
            coachId: coach.coach.id,
            traineeId: otherTrainee.trainee.id,
            sessions: [{ name: "جلسه ۱", movements: [{ movementId: movementA.id }] }],
        });
        await db.update(plan).set({ completedAt: new Date() }).where(eq(plan.id, completed.plan.id));

        // This trainee's plan from a previous coach: not this pair's, untouched.
        const previousCoachPlan = await createTestWorkoutPlan(db, {
            coachId: otherCoach.coach.id,
            traineeId: traineeSeed.trainee.id,
            sessions: [{ name: "جلسه ۱", movements: [{ movementId: movementB.id }] }],
        });

        const disconnected = await disconnectTraineeFromCoach(db, {
            traineeId: traineeSeed.trainee.id,
            coachId: coach.coach.id,
            endedReason: "trainee_left",
        });

        expect(disconnected).toBe(true);

        const [completedRow] = await db.select().from(plan).where(eq(plan.id, completed.plan.id));
        expect(completedRow?.endedReason).toBeNull();

        const [previousRow] = await db.select().from(plan).where(eq(plan.id, previousCoachPlan.plan.id));
        expect(previousRow?.completedAt).toBeNull();
        expect(previousRow?.endedReason).toBeNull();
    });

    it("is a no-op returning false when the pair is not connected", async () => {
        const coach = await createTestCoach(db);
        const otherCoach = await createTestCoach(db);
        const traineeSeed = await createTestTrainee(db, {
            coachId: otherCoach.coach.id,
            isSuspended: true,
            suspensionReason: "عدم پرداخت",
        });

        const disconnected = await disconnectTraineeFromCoach(db, {
            traineeId: traineeSeed.trainee.id,
            coachId: coach.coach.id,
            endedReason: "coach_removed",
        });

        expect(disconnected).toBe(false);

        const [traineeRow] = await db.select().from(trainee).where(eq(trainee.id, traineeSeed.trainee.id));
        expect(traineeRow?.coachId).toBe(otherCoach.coach.id);
        expect(traineeRow?.is_suspended).toBe(true);
    });

    it("does not overwrite the ended reason on a repeat call", async () => {
        const coach = await createTestCoach(db);
        const traineeSeed = await createTestTrainee(db, { coachId: coach.coach.id });
        const diet = await createDietPlan(coach.coach.id, traineeSeed.trainee.id);

        await disconnectTraineeFromCoach(db, {
            traineeId: traineeSeed.trainee.id,
            coachId: coach.coach.id,
            endedReason: "coach_removed",
        });
        const second = await disconnectTraineeFromCoach(db, {
            traineeId: traineeSeed.trainee.id,
            coachId: coach.coach.id,
            endedReason: "trainee_left",
        });

        expect(second).toBe(false);

        const [row] = await db.select().from(plan).where(eq(plan.id, diet.id));
        expect(row?.endedReason).toBe("coach_removed");
    });

    it("does not count disconnect-ended plans as completed for coach rank", async () => {
        // Ten eligible coaches (3+ trainees, 1 completed plan each) turn ranks on.
        const coaches = [];
        for (let i = 0; i < 10; i++) coaches.push(await createTestCoach(db));

        const move = async (coachId: string) =>
            (await db.insert(movement).values({ coachId, name: "حرکت رتبه" }).returning())[0]!;

        let target: Awaited<ReturnType<typeof createTestCoach>> | undefined;
        let extraTrainee: Awaited<ReturnType<typeof createTestTrainee>> | undefined;

        for (const [index, coach] of coaches.entries()) {
            const trainees = [];
            for (let t = 0; t < 3; t++) {
                trainees.push(await createTestTrainee(db, { coachId: coach.coach.id }));
            }
            const completed = await createTestWorkoutPlan(db, {
                coachId: coach.coach.id,
                traineeId: trainees[0]!.trainee.id,
                sessions: [
                    {
                        name: "جلسه ۱",
                        movements: [{ movementId: (await move(coach.coach.id)).id }],
                    },
                ],
            });
            await db.update(plan).set({ completedAt: new Date() }).where(eq(plan.id, completed.plan.id));

            // The target coach (second created, so not first on ties) gets a 4th
            // trainee with an active plan that a disconnect will end.
            if (index === 1) {
                target = coach;
                extraTrainee = await createTestTrainee(db, { coachId: coach.coach.id });
                await createDietPlan(coach.coach.id, extraTrainee.trainee.id);
            }
        }

        await disconnectTraineeFromCoach(db, {
            traineeId: extraTrainee!.trainee.id,
            coachId: target!.coach.id,
            endedReason: "coach_removed",
        });

        // Still tied at one completed plan, and the earlier coach wins the tie.
        await expect(getCoachRank(db, target!.coach.id)).resolves.toBe(2);
    });
});
