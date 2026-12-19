import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "./client.ts";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    notifyChanged,
    PLAN_REQUESTS_CHANGED_CHANNEL,
    TRAINEE_STATUS_CHANGED_CHANNEL,
} from "./notifications.ts";
import { plan, planRequest, trainee } from "./schema.ts";

export type PlanEndedReason = NonNullable<(typeof plan.$inferSelect)["endedReason"]>;

/**
 * Severs the coach–trainee link in one transaction: clears the trainee's
 * coach and suspension, ends their active plans with the given reason, and
 * rejects pending plan requests to that coach. History (plans, sessions,
 * progress, the accepted connection request) is left untouched.
 *
 * Returns false without changing anything when the pair is not currently
 * connected, so a repeated call is a safe no-op.
 */
export async function disconnectTraineeFromCoach(
    db: Database,
    { traineeId, coachId, endedReason }: { traineeId: string; coachId: string; endedReason: PlanEndedReason },
): Promise<boolean> {
    const disconnected = await db.transaction(async (tx) => {
        const [linked] = await tx
            .update(trainee)
            .set({ coachId: null, is_suspended: false, suspension_reason: null })
            .where(and(eq(trainee.id, traineeId), eq(trainee.coachId, coachId)))
            .returning({ id: trainee.id });

        if (!linked) return false;

        await tx
            .update(plan)
            .set({ completedAt: new Date(), endedReason })
            .where(and(eq(plan.traineeId, traineeId), eq(plan.coachId, coachId), isNull(plan.completedAt)));

        await tx
            .update(planRequest)
            .set({ status: "rejected" })
            .where(
                and(eq(planRequest.traineeId, traineeId), eq(planRequest.coachId, coachId), eq(planRequest.status, "pending")),
            );

        return true;
    });

    if (!disconnected) return false;

    // Best-effort: the disconnect is already saved, so a notification
    // failure must not fail it.
    const notify = async (label: string, run: () => Promise<void>) => {
        try {
            await run();
        } catch (err) {
            console.error(`failed to notify ${label} about disconnect`, err);
        }
    };

    await notify("coach", () => notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, coachId));
    await notify("coach", () => notifyChanged(PLAN_REQUESTS_CHANGED_CHANNEL, coachId));
    await notify("trainee", () => notifyChanged(TRAINEE_STATUS_CHANGED_CHANNEL, traineeId));

    return true;
}
