import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { coach as coachTable, plan } from "@fitness/db";
import {
    createTestCoach,
    createTestDb,
    createTestTrainee,
    createTestWorkoutPlan,
    prepareTestDatabase,
    resetTestDatabase,
} from "@fitness/db/testing";
import { asUser } from "../../../testing/harness.ts";
import { getCoachProfileFn } from "./data.remote.ts";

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

async function createEligibleCoach(completedPlans = 1) {
    const seededCoach = await createTestCoach(db);
    const trainee = await createTestTrainee(db, { coachId: seededCoach.coach.id });
    await createTestTrainee(db, { coachId: seededCoach.coach.id });
    await createTestTrainee(db, { coachId: seededCoach.coach.id });

    for (let index = 0; index < completedPlans; index += 1) {
        const { plan: created } = await createTestWorkoutPlan(db, {
            coachId: seededCoach.coach.id,
            traineeId: trainee.trainee.id,
            sessions: [],
        });
        await db.update(plan).set({ completedAt: new Date() }).where(eq(plan.id, created.id));
    }

    return seededCoach;
}

describe("getCoachProfileFn", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getCoachProfileFn())).rejects.toMatchObject({
            status: 401,
        });
    });

    it("returns the coach's own global rank", async () => {
        const coach = await createEligibleCoach(2);

        for (let index = 0; index < 9; index += 1) {
            await createEligibleCoach();
        }

        const profile = await asUser({ id: coach.coach.id }, () => getCoachProfileFn());

        expect(profile.rank).toBe(1);
    });

    it("returns null when the coach is not eligible for a rank", async () => {
        const coach = await createTestCoach(db);

        const profile = await asUser({ id: coach.coach.id }, () => getCoachProfileFn());

        expect(profile.rank).toBeNull();
    });

    it("returns the coach's telegram and whatsapp contacts", async () => {
        const coach = await createTestCoach(db);
        await db
            .update(coachTable)
            .set({ telegramUsername: "mycoach", whatsappPhone: "989123456789" })
            .where(eq(coachTable.id, coach.coach.id));

        const profile = await asUser({ id: coach.coach.id }, () => getCoachProfileFn());

        expect(profile.telegramUsername).toBe("mycoach");
        expect(profile.whatsappPhone).toBe("989123456789");
    });

    it("returns null contacts when the coach has none set", async () => {
        const coach = await createTestCoach(db);

        const profile = await asUser({ id: coach.coach.id }, () => getCoachProfileFn());

        expect(profile.telegramUsername).toBeNull();
        expect(profile.whatsappPhone).toBeNull();
    });
});
