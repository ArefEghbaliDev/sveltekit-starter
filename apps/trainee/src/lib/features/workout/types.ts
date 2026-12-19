import { z } from "zod/v4";

export const movementParamsSchema = z.object({
    movementId: z.uuid(), // plan_movement.id
});

export const workoutMovementStatusSchema = z.enum(["not_started", "in_progress", "completed"]);

export type WorkoutMovementStatus = z.infer<typeof workoutMovementStatusSchema>;

export type PlanSessionHistory = {
    id: string;
    planId: string;
    sessionId: string;
    completedAt: Date;
    durationSec: number | null;
    archived: boolean;
    createdAt: Date;
};

export type PlanCompletionState = {
    sessionsPerWeek: number;
    completedCount: number;
    totalCompletionsNeeded: number;
    currentWeek: number;
    currentSessionPosition: number; // 1-based within the week
    isPlanComplete: boolean;
};

export type SessionSummary = {
    id: string; // plan_session_history.id
    planId: string;
    sessionId: string;
    name: string;
    position: number;
    weekNumber: number;
    durationSec: number | null;
    completedAt: Date;
};

export type ActiveWorkout =
    | { state: "no_plan" }
    | { state: "completed"; history: SessionSummary[] }
    | {
          state: "active";
          session: {
              id: string;
              name: string;
              position: number;
              weekNumber: number;
              startedAt: Date | null;
          };
          movements: Array<{
              id: string;
              name: string;
              position: number;
              sets: number;
              reps: number;
              status: WorkoutMovementStatus;
              durationSec: number | null;
              supersetGroup: number | null;
          }>;
          progress: { completed: number; total: number };
          completion: PlanCompletionState;
          cta: {
              label: "شروع برنامه" | "ادامه برنامه";
              href: string | null;
          };
          history: SessionSummary[];
      };

export type WorkoutMovement = {
    id: string; // plan_movement.id
    name: string;
    description: string | null;
    categories: string[];
    sets: number;
    reps: number;
    status: WorkoutMovementStatus;
    startedAt: Date | null;
    completedAt: Date | null;
    durationSec: number | null;
    supersetGroup: number | null;
};

export type WorkoutMovementDetail = {
    movement: WorkoutMovement;
    session: {
        id: string;
        name: string;
        position: number;
        endedAt: Date | null;
    };
    isReadOnly: boolean;
    progress: { completed: number; total: number; index: number };
    nextMovement: {
        id: string;
        name: string;
        sets: number;
        reps: number;
    } | null;
    videoId: string | null;
    /** True when the movement uses a ready-made library video. */
    isPublicVideo: boolean;
    hasThumbnail: boolean;
    serverNow: number;
};
