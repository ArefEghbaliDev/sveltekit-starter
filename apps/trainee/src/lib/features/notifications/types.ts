import type { PlanType } from "@fitness/schema";

type BaseNotification = {
    /** Stable id, so a repeated event updates its toast instead of stacking a new one. */
    id: string;
    title: string;
    message: string;
    /** Where the toast's action button navigates. */
    href: string;
};

export type PlanAssignedNotification = BaseNotification & {
    type: "plan-assigned";
    planType: PlanType;
};

/** A toast notification. `type` selects the component that renders it. */
export type Notification = PlanAssignedNotification;
