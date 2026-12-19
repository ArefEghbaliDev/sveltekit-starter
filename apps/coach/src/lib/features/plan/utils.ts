import type { PlanDetail } from "@fitness/schema";

/**
 * Mirrors the server gates in `updatePlan`: completed/ended plans are locked
 * for both types; a workout plan additionally locks once started (diet plans
 * carry no progress, so they stay editable while active).
 */
export function isPlanEditable(detail: Pick<PlanDetail, "plan" | "hasStarted">): boolean {
    if (detail.plan.completedAt || detail.plan.endedReason) return false;
    if (detail.plan.type === "workout" && detail.hasStarted) return false;
    return true;
}

/** Persian week starting Saturday: dayOfWeek 1 = شنبه ... 7 = جمعه */
export const DAY_NAMES = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"] as const;

export function dayName(dayOfWeek: number): string {
    return DAY_NAMES[dayOfWeek - 1] ?? "—";
}

/** Progress percentage based on which session of the plan the trainee has reached. */
export function progressPercent(progress: { totalSessions: number; reachedSessions: number }): number {
    if (!progress.totalSessions) return 0;
    return Math.min(100, Math.round((progress.reachedSessions / progress.totalSessions) * 100));
}

/** 1-based session number the trainee is currently on, or null when all sessions are done. */
export function currentSessionNumber(progress: { totalSessions: number; reachedSessions: number }): number | null {
    if (!progress.totalSessions || progress.reachedSessions >= progress.totalSessions) return null;
    return progress.reachedSessions + 1;
}

export function getExperienceLabel(experience: string) {
    switch (experience) {
        case "beginner":
            return "تازه کار";
        case "intermediate":
            return "سطح متوسط";
        case "professional":
            return "حرفه ای";
        default:
            return experience;
    }
}
