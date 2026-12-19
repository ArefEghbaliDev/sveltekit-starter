import { describe, expect, it } from "vite-plus/test";
import { hasPerfectAdherence } from "./utils.ts";

const WEEK_MS = 7 * 86_400_000;

const planCreatedAt = new Date("2026-01-01T00:00:00Z");
const sessions = [
    { id: "s1", position: 1 },
    { id: "s2", position: 2 },
];

function historyFor(ids: string[], start = planCreatedAt): { sessionId: string; completedAt: Date }[] {
    return ids.map((sessionId, index) => ({
        sessionId,
        completedAt: new Date(start.getTime() + index * 86_400_000),
    }));
}

describe("hasPerfectAdherence", () => {
    it("returns false without history or sessions", () => {
        expect(
            hasPerfectAdherence({
                planCreatedAt,
                duration: 1,
                sessions,
                history: [],
            }),
        ).toBe(false);
        expect(
            hasPerfectAdherence({
                planCreatedAt,
                duration: 1,
                sessions: [],
                history: historyFor(["s1"]),
            }),
        ).toBe(false);
    });

    it("accepts sessions completed in order within their week", () => {
        expect(
            hasPerfectAdherence({
                planCreatedAt,
                duration: 1,
                sessions,
                history: historyFor(["s1", "s2"]),
                now: new Date(planCreatedAt.getTime() + WEEK_MS),
            }),
        ).toBe(true);
    });

    it("rejects out-of-order sessions", () => {
        expect(
            hasPerfectAdherence({
                planCreatedAt,
                duration: 1,
                sessions,
                history: historyFor(["s2", "s1"]),
                now: new Date(planCreatedAt.getTime() + WEEK_MS),
            }),
        ).toBe(false);
    });

    it("rejects a session completed in the wrong week", () => {
        expect(
            hasPerfectAdherence({
                planCreatedAt,
                duration: 2,
                sessions,
                history: [
                    ...historyFor(["s1", "s2"]),
                    {
                        sessionId: "s1",
                        completedAt: new Date(planCreatedAt.getTime() + 86_400_000),
                    },
                ],
                now: new Date(planCreatedAt.getTime() + 2 * WEEK_MS),
            }),
        ).toBe(false);
    });

    it("rejects when a fully elapsed week was missed", () => {
        expect(
            hasPerfectAdherence({
                planCreatedAt,
                duration: 2,
                sessions,
                history: historyFor(["s1", "s2"]),
                now: new Date(planCreatedAt.getTime() + 2 * WEEK_MS),
            }),
        ).toBe(false);
    });

    it("rejects extra completions from a replay", () => {
        expect(
            hasPerfectAdherence({
                planCreatedAt,
                duration: 1,
                sessions,
                history: historyFor(["s1", "s2", "s1", "s2"]),
                now: new Date(planCreatedAt.getTime() + WEEK_MS),
            }),
        ).toBe(false);
    });
});
