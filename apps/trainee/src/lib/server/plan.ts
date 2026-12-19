import { and, count, desc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { getDb, plan, planMovement, planSession, trainee, user, type Database } from "@fitness/db";

/** The coach the trainee is currently connected to, if any. */
async function getCurrentCoachId(db: Database, traineeId: string): Promise<string | null> {
    const [row] = await db.select({ coachId: trainee.coachId }).from(trainee).where(eq(trainee.id, traineeId)).limit(1);

    return row?.coachId ?? null;
}

/**
 * Types of active plans from the trainee's current coach. A plan is active
 * while it is neither completed nor ended by a disconnect.
 */
export async function getActivePlanTypes(db: Database, traineeId: string) {
    const coachId = await getCurrentCoachId(db, traineeId);
    if (!coachId) return [];

    const rows = await db
        .selectDistinct({ type: plan.type })
        .from(plan)
        .where(and(eq(plan.traineeId, traineeId), eq(plan.coachId, coachId), isNull(plan.completedAt), isNull(plan.endedReason)));

    return rows.map((row) => row.type);
}

/** The newest active plan of the given type from the trainee's current coach. */
async function getActivePlanOfType(db: Database, traineeId: string, type: "workout" | "diet") {
    const coachId = await getCurrentCoachId(db, traineeId);
    if (!coachId) return undefined;

    const [active] = await db
        .select()
        .from(plan)
        .where(
            and(
                eq(plan.traineeId, traineeId),
                eq(plan.coachId, coachId),
                eq(plan.type, type),
                isNull(plan.completedAt),
                isNull(plan.endedReason),
            ),
        )
        .orderBy(desc(plan.createdAt))
        .limit(1);

    return active;
}

/** The newest active workout plan from the trainee's current coach. */
export async function getActivePlan(db: Database, traineeId: string) {
    return getActivePlanOfType(db, traineeId, "workout");
}

/** The newest active diet plan from the trainee's current coach. */
export async function getActiveDietPlan(db: Database, traineeId: string) {
    return getActivePlanOfType(db, traineeId, "diet");
}

/**
 * Every plan of the trainee except the excluded (active) ones, newest first,
 * with the authoring coach's name and workout session progress.
 */
export async function getPlanHistory(db: Database, traineeId: string, excludePlanIds: string[]) {
    const conditions = [eq(plan.traineeId, traineeId)];
    if (excludePlanIds.length) conditions.push(notInArray(plan.id, excludePlanIds));

    return db
        .select({
            id: plan.id,
            title: plan.title,
            description: plan.description,
            type: plan.type,
            duration: plan.duration,
            completedAt: plan.completedAt,
            endedReason: plan.endedReason,
            createdAt: plan.createdAt,
            coachName: user.name,
            totalSessions: count(planSession.id),
            reachedSessions: count(planSession.startDate),
        })
        .from(plan)
        .innerJoin(user, eq(user.id, plan.coachId))
        .leftJoin(planSession, eq(planSession.planId, plan.id))
        .where(and(...conditions))
        .groupBy(plan.id, user.name)
        .orderBy(desc(plan.createdAt));
}

/** The newest workout plan regardless of completion, used to keep archives viewable. */
export async function getLatestPlan(db: Database, traineeId: string) {
    const [latest] = await db
        .select()
        .from(plan)
        .where(and(eq(plan.traineeId, traineeId), eq(plan.type, "workout")))
        .orderBy(desc(plan.createdAt))
        .limit(1);

    return latest;
}

export type PlanActionResult = { ok: true } | { ok: false; message: string };

/** Resets every session and movement of the latest plan so the trainee can run it again. */
export async function replayActivePlan(traineeId: string): Promise<PlanActionResult> {
    const db = getDb();
    const latest = await getLatestPlan(db, traineeId);
    const coachId = await getCurrentCoachId(db, traineeId);

    // Only the current coach's active plan can be replayed; a plan ended by a
    // disconnect stays history.
    if (!latest || !coachId || latest.coachId !== coachId || latest.completedAt !== null || latest.endedReason !== null)
        return { ok: false, message: "برنامه‌ای پیدا نشد" };

    const planId = latest.id;

    await db.transaction(async (tx) => {
        const sessions = await tx.select({ id: planSession.id }).from(planSession).where(eq(planSession.planId, planId));

        if (sessions.length) {
            await tx
                .update(planMovement)
                .set({
                    status: "not_started",
                    startedAt: null,
                    completedAt: null,
                    durationSec: null,
                })
                .where(
                    inArray(
                        planMovement.sessionId,
                        sessions.map((session) => session.id),
                    ),
                );
        }

        await tx
            .update(planSession)
            .set({ startDate: null, endDate: null, durationSec: null })
            .where(eq(planSession.planId, planId));
    });

    return { ok: true };
}
