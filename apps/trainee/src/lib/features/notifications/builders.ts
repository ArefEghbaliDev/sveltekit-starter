import type { PlanType } from "@fitness/schema";
import type { PlanAssignedNotification } from "./types.ts";

function planTypeLabel(type: PlanType) {
    return type === "workout" ? "تمرینی" : "غذایی";
}

export function planAssignedNotification(latest: { type: PlanType }): PlanAssignedNotification {
    return {
        id: "plan-assigned",
        type: "plan-assigned",
        title: "برنامه جدید آماده شد",
        message: `برنامه ${planTypeLabel(latest.type)} جدیدت آماده شد`,
        href: "/plan",
        planType: latest.type,
    };
}
