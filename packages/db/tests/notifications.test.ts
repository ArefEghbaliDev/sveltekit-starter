import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL,
    notifyChanged,
    subscribeToChanged,
} from "../src/notifications.ts";
import { prepareTestDatabase, resolveTestDatabaseUrl, subscriptionWokeWithin, waitForSubscriptionWake } from "../src/testing.ts";

// Point DATABASE_URL at the db-package test database before any getDb() call
// (notifications notify/subscribe go through the shared client).
resolveTestDatabaseUrl("db");

beforeAll(async () => {
    await prepareTestDatabase();
});

afterAll(() => {
    // The shared LISTEN client in notifications.ts is process-lifetime; there
    // is no close hook, so nothing to tear down here.
});

describe("change notifications", () => {
    it("wakes a subscription for the notified recipient", async () => {
        const coachId = crypto.randomUUID();
        const subscription = subscribeToChanged(coachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL]);

        try {
            await expect(
                waitForSubscriptionWake(subscription, {
                    notify: () => notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, coachId),
                }),
            ).resolves.toBeUndefined();
        } finally {
            subscription.close();
        }
    }, 15_000);

    it("does not wake a subscription for a different recipient", async () => {
        const notifiedCoachId = crypto.randomUUID();
        const otherCoachId = crypto.randomUUID();
        const subscription = subscribeToChanged(otherCoachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL]);

        try {
            await notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, notifiedCoachId);

            await expect(subscriptionWokeWithin(subscription, 800)).resolves.toBe(false);
        } finally {
            subscription.close();
        }
    }, 15_000);

    it("wakes when any subscribed channel changes", async () => {
        const coachId = crypto.randomUUID();
        const subscription = subscribeToChanged(coachId, [
            COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
            COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL,
        ]);

        try {
            await expect(
                waitForSubscriptionWake(subscription, {
                    notify: () => notifyChanged(COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL, coachId),
                }),
            ).resolves.toBeUndefined();
        } finally {
            subscription.close();
        }
    }, 15_000);
});
