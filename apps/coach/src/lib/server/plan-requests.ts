import { and, count, desc, eq } from "drizzle-orm";
import { getDb, planRequest, trainee, user } from "@fitness/db";
import type { PlanRequestDetail } from "@fitness/schema";

export async function countPendingPlanRequests(coachId: string): Promise<number> {
    const [row] = await getDb()
        .select({ value: count() })
        .from(planRequest)
        .where(and(eq(planRequest.coachId, coachId), eq(planRequest.status, "pending")));

    return row.value;
}

export async function readPendingPlanRequests(coachId: string, limit?: number): Promise<PlanRequestDetail[]> {
    const query = getDb()
        .select({
            id: planRequest.id,
            traineeId: planRequest.traineeId,
            traineeName: user.name,
            type: planRequest.type,
            notes: planRequest.notes,
            audio_note_url: planRequest.audio_note_url,
            images: planRequest.images,
            status: planRequest.status,
            createdAt: planRequest.createdAt,
        })
        .from(planRequest)
        .innerJoin(trainee, eq(trainee.id, planRequest.traineeId))
        .innerJoin(user, eq(user.id, trainee.id))
        .where(and(eq(planRequest.coachId, coachId), eq(planRequest.status, "pending")))
        .orderBy(desc(planRequest.createdAt));

    const rows = await (limit ? query.limit(limit) : query);

    return rows as PlanRequestDetail[];
}
