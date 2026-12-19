import type { PlanType } from "@fitness/schema";
import type {
    ConnectionRequestNotification,
    LatestConnectionRequest,
    LatestPlanRequest,
    PlanRequestNotification,
} from "./types.ts";

function planTypeLabel(type: PlanType) {
    return type === "workout" ? "تمرینی" : "غذایی";
}

export function planRequestNotification(latest: LatestPlanRequest | null, count: number): PlanRequestNotification {
    return {
        id: "plan-request",
        type: "plan-request",
        title: "درخواست برنامه جدید",
        message:
            count === 1 && latest
                ? `${latest.traineeName} درخواست برنامه ${planTypeLabel(latest.type)} فرستاد`
                : `${count} درخواست برنامه جدید داری`,
        href: "/plan-requests",
        planType: latest?.type ?? null,
    };
}

export function connectionRequestNotification(
    latest: LatestConnectionRequest | null,
    count: number,
): ConnectionRequestNotification {
    return {
        id: "connection-request",
        type: "connection-request",
        title: "درخواست اتصال جدید",
        message: count === 1 && latest ? `${latest.traineeName} درخواست اتصال فرستاد` : `${count} درخواست اتصال جدید داری`,
        href: "/plan-requests",
    };
}
