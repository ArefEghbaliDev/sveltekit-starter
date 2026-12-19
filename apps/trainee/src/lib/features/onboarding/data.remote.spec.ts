import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { trainee } from "@fitness/db";
import { createTestCoach, createTestDb, createTestTrainee, prepareTestDatabase, resetTestDatabase } from "@fitness/db/testing";
import { asUser } from "../../../testing/harness.ts";
import { completeOnboarding } from "./data.remote.ts";

const { db, close } = createTestDb();

const validInput = {
    height: 178,
    weight: 74,
    experience: "intermediate" as const,
    availability: "عصرها بعد از ساعت ۱۸",
    goal: "افزایش حجم عضلانی",
};

beforeAll(async () => {
    await prepareTestDatabase();
});

beforeEach(async () => {
    await resetTestDatabase();
});

afterAll(async () => {
    await close();
});

describe("completeOnboarding", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => completeOnboarding(validInput), "POST")).rejects.toMatchObject({ status: 401 });
    });

    it("rejects a non-trainee account", async () => {
        const coach = await createTestCoach(db);

        await expect(asUser({ id: coach.coach.id }, () => completeOnboarding(validInput), "POST")).rejects.toMatchObject({
            status: 403,
        });
    });

    it("stores measurements and marks the trainee as onboarded", async () => {
        const seeded = await createTestTrainee(db, { isOnboarded: false });

        const result = await asUser({ id: seeded.trainee.id }, () => completeOnboarding(validInput), "POST");

        expect(result).toEqual({ id: seeded.trainee.id });

        const [row] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(row).toMatchObject({
            is_onboarded: true,
            height: 178,
            weight: 74,
            experience: "intermediate",
            availability: validInput.availability,
            goal: validInput.goal,
        });
    });

    it("rejects invalid measurements before touching the database", async () => {
        const seeded = await createTestTrainee(db, { isOnboarded: false });

        await expect(
            asUser({ id: seeded.trainee.id }, () => completeOnboarding({ ...validInput, height: 20 }), "POST"),
        ).rejects.toThrow();

        const [row] = await db.select().from(trainee).where(eq(trainee.id, seeded.trainee.id));
        expect(row.is_onboarded).toBe(false);
    });

    it("rejects onboarding twice", async () => {
        const seeded = await createTestTrainee(db, { isOnboarded: false });
        const user = { id: seeded.trainee.id };

        await asUser(user, () => completeOnboarding(validInput), "POST");

        await expect(asUser(user, () => completeOnboarding(validInput), "POST")).rejects.toMatchObject({ status: 409 });
    });
});
