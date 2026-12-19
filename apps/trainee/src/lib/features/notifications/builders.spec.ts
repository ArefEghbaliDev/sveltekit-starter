import { describe, expect, it } from "vite-plus/test";
import { planAssignedNotification } from "./builders.ts";

describe("planAssignedNotification", () => {
    it("builds a workout plan notification", () => {
        expect(planAssignedNotification({ type: "workout" })).toEqual({
            id: "plan-assigned",
            type: "plan-assigned",
            title: "برنامه جدید آماده شد",
            message: "برنامه تمرینی جدیدت آماده شد",
            href: "/plan",
            planType: "workout",
        });
    });

    it("labels diet plans", () => {
        expect(planAssignedNotification({ type: "diet" })).toMatchObject({
            message: "برنامه غذایی جدیدت آماده شد",
            planType: "diet",
        });
    });
});
