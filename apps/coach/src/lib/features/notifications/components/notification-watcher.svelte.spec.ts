import { flushSync } from "svelte";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { render } from "vitest-browser-svelte";
import NotificationWatcher from "./notification-watcher.svelte";
import { setSummary } from "./notification-summary.mock.svelte.ts";
import type { PendingRequestSummary } from "../types.ts";

const mocks = vi.hoisted(() => ({
    showNotification: vi.fn(),
}));

vi.mock("../factory.ts", () => ({ showNotification: mocks.showNotification }));
vi.mock("../data.remote.ts", async () => {
    const { summaryState } = await import("./notification-summary.mock.svelte.ts");

    return { getPendingRequestSummary: () => summaryState };
});

function summary(overrides: Partial<PendingRequestSummary> = {}): PendingRequestSummary {
    return {
        planCount: 0,
        connectionCount: 0,
        total: 0,
        latestPlan: null,
        latestConnection: null,
        ...overrides,
    };
}

/** Renders with an initial summary and lets the effect record it as the baseline. */
function renderWatcher(initial: PendingRequestSummary = summary()) {
    setSummary(initial);
    render(NotificationWatcher);
    flushSync();
}

function update(next: PendingRequestSummary) {
    setSummary(next);
    flushSync();
}

describe("notification-watcher.svelte", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("does not notify for requests that were already pending on load", () => {
        renderWatcher(
            summary({
                planCount: 1,
                connectionCount: 1,
                total: 2,
                latestPlan: {
                    id: "plan-1",
                    traineeName: "سارا",
                    type: "workout",
                    createdAt: new Date(),
                },
                latestConnection: {
                    id: "connection-1",
                    traineeName: "مهدی",
                    createdAt: new Date(),
                },
            }),
        );

        expect(mocks.showNotification).not.toHaveBeenCalled();
    });

    it("notifies when a trainee sends a connection request", () => {
        renderWatcher();
        update(
            summary({
                connectionCount: 1,
                total: 1,
                latestConnection: {
                    id: "connection-1",
                    traineeName: "سارا",
                    createdAt: new Date(),
                },
            }),
        );

        expect(mocks.showNotification).toHaveBeenCalledWith(
            expect.objectContaining({ id: "connection-request", type: "connection-request" }),
        );
        expect(mocks.showNotification).toHaveBeenCalledTimes(1);
    });

    it("notifies when a trainee sends a plan request", () => {
        renderWatcher();
        update(
            summary({
                planCount: 1,
                total: 1,
                latestPlan: {
                    id: "plan-1",
                    traineeName: "سارا",
                    type: "workout",
                    createdAt: new Date(),
                },
            }),
        );

        expect(mocks.showNotification).toHaveBeenCalledWith(
            expect.objectContaining({ id: "plan-request", type: "plan-request" }),
        );
        expect(mocks.showNotification).toHaveBeenCalledTimes(1);
    });

    it("notifies once per request type when both increase", () => {
        renderWatcher();
        update(summary({ planCount: 1, connectionCount: 1, total: 2 }));

        expect(mocks.showNotification).toHaveBeenCalledTimes(2);
        expect(mocks.showNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "plan-request" }));
        expect(mocks.showNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "connection-request" }));
    });

    it("does not notify when requests are resolved", () => {
        renderWatcher(summary({ connectionCount: 2, total: 2 }));
        update(summary({ connectionCount: 1, total: 1 }));

        expect(mocks.showNotification).not.toHaveBeenCalled();
    });
});
