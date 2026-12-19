import { flushSync } from "svelte";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "vitest-browser-svelte";
import NotificationBell from "./notification-bell.svelte";
import { setSummary } from "./notification-summary.mock.svelte.ts";
import type { PendingRequestSummary } from "../types.ts";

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

describe("notification-bell.svelte", () => {
    it("links to the plan requests page without a badge when nothing is pending", async () => {
        setSummary(summary());
        render(NotificationBell);

        await expect.element(page.getByRole("link", { name: "اعلان‌ها" })).toHaveAttribute("href", "/plan-requests");
        await expect.element(page.getByText("0")).not.toBeInTheDocument();
    });

    it("announces and counts both plan and connection requests", async () => {
        setSummary(summary({ planCount: 1, connectionCount: 2, total: 3 }));
        render(NotificationBell);

        await expect
            .element(
                page.getByRole("link", {
                    name: "اعلان‌ها؛ 1 درخواست برنامه و 2 درخواست اتصال",
                }),
            )
            .toBeInTheDocument();
        await expect.element(page.getByText("3")).toBeInTheDocument();
    });

    it("announces only connection requests when no plan request is pending", async () => {
        setSummary(summary({ connectionCount: 2, total: 2 }));
        render(NotificationBell);

        await expect.element(page.getByRole("link", { name: "اعلان‌ها؛ 2 درخواست اتصال" })).toBeInTheDocument();
        await expect.element(page.getByText("2")).toBeInTheDocument();
    });

    it("caps the badge at 99+", async () => {
        setSummary(summary({ planCount: 120, total: 120 }));
        render(NotificationBell);

        await expect.element(page.getByText("99+")).toBeInTheDocument();
    });

    it("does not shake for requests that were already pending on load", () => {
        setSummary(summary({ planCount: 1, total: 1 }));
        render(NotificationBell);
        flushSync();

        expect(document.querySelector(".bell-shake")).toBeNull();
    });

    it("shakes when a new request arrives", () => {
        setSummary(summary());
        render(NotificationBell);
        flushSync();

        setSummary(summary({ planCount: 1, total: 1 }));
        flushSync();

        expect(document.querySelector(".bell-shake")).not.toBeNull();
    });

    it("does not shake when requests are resolved or unchanged", () => {
        setSummary(summary({ connectionCount: 2, total: 2 }));
        render(NotificationBell);
        flushSync();

        setSummary(summary({ connectionCount: 1, total: 1 }));
        flushSync();
        expect(document.querySelector(".bell-shake")).toBeNull();

        setSummary(summary({ connectionCount: 1, total: 1 }));
        flushSync();
        expect(document.querySelector(".bell-shake")).toBeNull();
    });
});
