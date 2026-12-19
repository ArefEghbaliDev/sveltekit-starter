import { and, count, desc, eq } from "drizzle-orm";
import { coachTraineeRequest, getDb, planRequest, trainee, user } from "@fitness/db";
import type { PendingRequestSummary } from "#lib/features/notifications/types.ts";

export async function readPendingRequestSummary(coachId: string): Promise<PendingRequestSummary> {
    const db = getDb();

    const [planCountRows, connectionCountRows, latestPlanRows, latestConnectionRows] = await Promise.all([
        db
            .select({ value: count() })
            .from(planRequest)
            .where(and(eq(planRequest.coachId, coachId), eq(planRequest.status, "pending"))),
        db
            .select({ value: count() })
            .from(coachTraineeRequest)
            .where(and(eq(coachTraineeRequest.coachId, coachId), eq(coachTraineeRequest.status, "pending"))),
        db
            .select({
                id: planRequest.id,
                traineeName: user.name,
                type: planRequest.type,
                createdAt: planRequest.createdAt,
            })
            .from(planRequest)
            .innerJoin(trainee, eq(trainee.id, planRequest.traineeId))
            .innerJoin(user, eq(user.id, trainee.id))
            .where(and(eq(planRequest.coachId, coachId), eq(planRequest.status, "pending")))
            .orderBy(desc(planRequest.createdAt))
            .limit(1),
        db
            .select({
                id: coachTraineeRequest.id,
                traineeName: user.name,
                createdAt: coachTraineeRequest.createdAt,
            })
            .from(coachTraineeRequest)
            .innerJoin(trainee, eq(trainee.id, coachTraineeRequest.traineeId))
            .innerJoin(user, eq(user.id, trainee.id))
            .where(and(eq(coachTraineeRequest.coachId, coachId), eq(coachTraineeRequest.status, "pending")))
            .orderBy(desc(coachTraineeRequest.createdAt))
            .limit(1),
    ]);

    const planCount = planCountRows[0]?.value ?? 0;
    const connectionCount = connectionCountRows[0]?.value ?? 0;

    return {
        planCount,
        connectionCount,
        total: planCount + connectionCount,
        latestPlan: latestPlanRows[0] ?? null,
        latestConnection: latestConnectionRows[0] ?? null,
    };
}
