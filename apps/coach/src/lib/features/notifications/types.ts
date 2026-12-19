import type { PlanType } from "@fitness/schema";

export type LatestPlanRequest = {
    id: string;
    traineeName: string;
    type: PlanType;
    createdAt: Date;
};

export type LatestConnectionRequest = {
    id: string;
    traineeName: string;
    createdAt: Date;
};

export type PendingRequestSummary = {
    planCount: number;
    connectionCount: number;
    total: number;
    latestPlan: LatestPlanRequest | null;
    latestConnection: LatestConnectionRequest | null;
};

type BaseNotification = {
    /** Stable id, so a repeated event updates its toast instead of stacking a new one. */
    id: string;
    title: string;
    message: string;
    /** Where the toast's action button navigates. */
    href: string;
};

export type PlanRequestNotification = BaseNotification & {
    type: "plan-request";
    planType: PlanType | null;
};

export type ConnectionRequestNotification = BaseNotification & {
    type: "connection-request";
};

/** A toast notification. `type` selects the component that renders it. */
export type Notification = PlanRequestNotification | ConnectionRequestNotification;
