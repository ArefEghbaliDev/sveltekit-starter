import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { readPendingRequestSummary } from "#lib/server/request-summary.ts";

const mocks = vi.hoisted(() => ({
    /** Rows returned by each `select` chain, in query order. */
    results: [] as unknown[][],
}));

vi.mock("drizzle-orm", () => ({
    and: (...conditions: unknown[]) => conditions,
    count: () => "count",
    desc: (column: unknown) => ({ desc: column }),
    eq: (column: unknown, value: unknown) => ({ column, value }),
}));

/** A drizzle query builder stand-in: every chained call returns itself, awaiting yields the rows. */
class FakeQuery extends Promise<unknown[]> {
    from = () => this;
    innerJoin = () => this;
    where = () => this;
    orderBy = () => this;
    limit = () => this;
}

vi.mock("@fitness/db", () => ({
    getDb: () => ({
        select: () => new FakeQuery((resolve) => resolve(mocks.results.shift() ?? [])),
    }),
    coachTraineeRequest: {
        id: "connection.id",
        coachId: "connection.coachId",
        traineeId: "connection.traineeId",
        status: "connection.status",
        createdAt: "connection.createdAt",
    },
    planRequest: {
        id: "plan.id",
        coachId: "plan.coachId",
        traineeId: "plan.traineeId",
        status: "plan.status",
        type: "plan.type",
        createdAt: "plan.createdAt",
    },
    trainee: { id: "trainee.id" },
    user: { id: "user.id", name: "user.name" },
}));

describe("readPendingRequestSummary", () => {
    const coachId = "coach-1";

    beforeEach(() => {
        mocks.results = [];
    });

    it("combines pending plan and connection requests into one summary", async () => {
        const createdAt = new Date("2026-12-06T10:00:00Z");
        const latestPlan = {
            id: "plan-request-1",
            traineeName: "سارا",
            type: "workout" as const,
            createdAt,
        };
        const latestConnection = {
            id: "connection-request-1",
            traineeName: "مهدی",
            createdAt,
        };

        mocks.results = [
            [{ value: 2 }], // pending plan requests
            [{ value: 1 }], // pending connection requests
            [latestPlan],
            [latestConnection],
        ];

        await expect(readPendingRequestSummary(coachId)).resolves.toEqual({
            planCount: 2,
            connectionCount: 1,
            total: 3,
            latestPlan,
            latestConnection,
        });
    });

    it("returns an empty summary when no request is pending", async () => {
        mocks.results = [[], [], [], []];

        await expect(readPendingRequestSummary(coachId)).resolves.toEqual({
            planCount: 0,
            connectionCount: 0,
            total: 0,
            latestPlan: null,
            latestConnection: null,
        });
    });
});
