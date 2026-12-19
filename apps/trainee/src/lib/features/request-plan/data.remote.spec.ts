import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { planRequest } from "@fitness/db";
import {
    createTestCoach,
    createTestDb,
    createTestPlanRequest,
    createTestTrainee,
    prepareTestDatabase,
    resetTestDatabase,
} from "@fitness/db/testing";
import { asUser } from "../../../testing/harness.ts";
import { getMyPlanRequest } from "./data.remote.ts";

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

describe("getMyPlanRequest", () => {
    it("rejects unauthenticated calls", async () => {
        await expect(asUser(null, () => getMyPlanRequest())).rejects.toMatchObject({ status: 401 });
    });

    it("returns null when there is no pending request", async () => {
        const trainee = await createTestTrainee(db);

        await expect(asUser({ id: trainee.trainee.id }, () => getMyPlanRequest())).resolves.toBe(null);
    });

    it("returns the trainee's pending request", async () => {
        const coach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
        const request = await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: trainee.trainee.id,
            type: "diet",
            notes: "رژیم کاهش وزن",
        });

        const result = await asUser({ id: trainee.trainee.id }, () => getMyPlanRequest());

        expect(result).toMatchObject({
            id: request.id,
            type: "diet",
            notes: "رژیم کاهش وزن",
            audioUrl: null,
            imageUrls: [],
        });
    });

    it("ignores fulfilled requests and other trainees' requests", async () => {
        const coach = await createTestCoach(db);
        const trainee = await createTestTrainee(db, { coachId: coach.coach.id });
        const other = await createTestTrainee(db, { coachId: coach.coach.id });
        const request = await createTestPlanRequest(db, {
            coachId: coach.coach.id,
            traineeId: trainee.trainee.id,
        });
        await db.update(planRequest).set({ status: "fulfilled" }).where(eq(planRequest.id, request.id));

        await expect(asUser({ id: trainee.trainee.id }, () => getMyPlanRequest())).resolves.toBe(null);
        await expect(asUser({ id: other.trainee.id }, () => getMyPlanRequest())).resolves.toBe(null);
    });
});
