import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { createTestCoach, createTestDb, prepareTestDatabase, resetTestDatabase } from "@fitness/db/testing";
import { load } from "./+layout.server.ts";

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

async function runLoad(userId: string, pathname: string, subscriptionActive: boolean) {
    try {
        return await load({
            locals: {
                user: { id: userId },
                session: { id: "test-session", userId },
                subscriptionActive,
            },
            url: new URL(`http://localhost${pathname}`),
        } as never);
    } catch (thrown) {
        return thrown as { status: number; location: string };
    }
}

describe("subscription guard layout", () => {
    it("redirects a locked coach from protected routes to /subscription", async () => {
        const { coach } = await createTestCoach(db);

        for (const pathname of ["/", "/plans", "/trainees", "/onboarding"]) {
            expect(await runLoad(coach.id, pathname, false)).toMatchObject({
                status: 303,
                location: "/subscription",
            });
        }
    });

    it("lets a locked coach stay on /subscription", async () => {
        const { coach } = await createTestCoach(db);

        expect(await runLoad(coach.id, "/subscription", false)).toEqual({
            subscriptionRequired: true,
        });
    });

    it("lets an active coach use protected routes and the subscription page", async () => {
        const { coach } = await createTestCoach(db);

        expect(await runLoad(coach.id, "/", true)).toEqual({ subscriptionRequired: false });
        expect(await runLoad(coach.id, "/subscription", true)).toEqual({
            subscriptionRequired: false,
        });
    });

    it("keeps the onboarding guard ahead of the subscription guard", async () => {
        const { coach } = await createTestCoach(db, { isOnboarded: false });

        expect(await runLoad(coach.id, "/", false)).toMatchObject({
            status: 303,
            location: "/onboarding",
        });
        expect(await runLoad(coach.id, "/onboarding", false)).toEqual({
            subscriptionRequired: false,
        });
    });
});
