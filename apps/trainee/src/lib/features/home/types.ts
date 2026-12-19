import type { WorkoutMovementStatus } from "../workout/types.ts";

export type PlanSummary = {
    id: string;
    title: string;
    weeks: number;
    totalSessions: number;
    completedSessions: number;
    totalMovements: number;
    completionPercent: number;
};

export type ActivityStats = {
    totalCompleted: number;
    daysSinceFirstSession: number | null;
};

export type CurrentSession = {
    id: string;
    planId: string;
    name: string;
    position: number;
    totalMovements: number;
    movement: {
        id: string;
        name: string;
        position: number;
        status: WorkoutMovementStatus;
        categories: string[];
    } | null;
};

export type HomeData =
    | { state: "no_plan" }
    | { state: "finished"; plan: PlanSummary }
    | {
          state: "active";
          plan: PlanSummary;
          activity: ActivityStats;
          session: CurrentSession;
      };
