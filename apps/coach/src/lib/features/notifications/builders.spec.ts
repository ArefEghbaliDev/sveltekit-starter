import { describe, expect, it } from "vite-plus/test";
import { connectionRequestNotification, planRequestNotification } from "./builders.ts";

describe("planRequestNotification", () => {
    it("names the trainee and the requested plan type for a single request", () => {
        expect(
            planRequestNotification(
                {
                    id: "plan-1",
                    traineeName: "سارا",
                    type: "workout",
                    createdAt: new Date(),
                },
                1,
            ),
        ).toEqual({
            id: "plan-request",
            type: "plan-request",
            title: "درخواست برنامه جدید",
            message: "سارا درخواست برنامه تمرینی فرستاد",
            href: "/plan-requests",
            planType: "workout",
        });
    });

    it("labels diet plans", () => {
        expect(
            planRequestNotification({ id: "plan-1", traineeName: "سارا", type: "diet", createdAt: new Date() }, 1).message,
        ).toBe("سارا درخواست برنامه غذایی فرستاد");
    });

    it("uses a count message when several requests arrive at once", () => {
        expect(planRequestNotification(null, 3)).toMatchObject({
            message: "3 درخواست برنامه جدید داری",
            planType: null,
        });
    });
});

describe("connectionRequestNotification", () => {
    it("names the trainee for a single request", () => {
        expect(connectionRequestNotification({ id: "connection-1", traineeName: "سارا", createdAt: new Date() }, 1)).toEqual({
            id: "connection-request",
            type: "connection-request",
            title: "درخواست اتصال جدید",
            message: "سارا درخواست اتصال فرستاد",
            href: "/plan-requests",
        });
    });

    it("uses a count message when several requests arrive at once", () => {
        expect(connectionRequestNotification(null, 2).message).toBe("2 درخواست اتصال جدید داری");
    });
});
