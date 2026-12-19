import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "vitest-browser-svelte";
import PlanRequestToast from "./plan-request-toast.svelte";
import type { PlanRequestNotification } from "../types.ts";

function notification(overrides: Partial<PlanRequestNotification> = {}): PlanRequestNotification {
    return {
        id: "plan-request",
        type: "plan-request",
        title: "درخواست برنامه جدید",
        message: "سارا درخواست برنامه تمرینی فرستاد",
        href: "/plan-requests",
        planType: "workout",
        ...overrides,
    };
}

describe("plan-request-toast.svelte", () => {
    it("renders the notification title and message", async () => {
        render(PlanRequestToast, { notification: notification() });

        await expect.element(page.getByText("درخواست برنامه جدید")).toBeInTheDocument();
        await expect.element(page.getByText("سارا درخواست برنامه تمرینی فرستاد")).toBeInTheDocument();
    });

    it("links to the notification href from the action button", async () => {
        render(PlanRequestToast, { notification: notification() });

        await expect.element(page.getByRole("link", { name: "مشاهده" })).toHaveAttribute("href", "/plan-requests");
    });

    it("closes the toast from the close button", async () => {
        const closeToast = vi.fn();
        render(PlanRequestToast, { notification: notification(), closeToast });

        await page.getByRole("button", { name: "بستن" }).click();

        expect(closeToast).toHaveBeenCalled();
    });
});
