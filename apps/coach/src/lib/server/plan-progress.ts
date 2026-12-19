import { and, count, eq, getColumns, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { getDb, movement, planMeal, planMovement, planSession, planSessionHistory, type Database } from "@fitness/db";
import type { PlanMeal, PlanMovementDetail, PlanProgress, PlanSessionDetail } from "@fitness/schema";

/**
 * Aggregated session progress for the given plan ids, in a single grouped query.
 * A session counts as "reached" once the trainee starts it (any movement status
 * beyond "not_started"), so being on session 4 of 10 gives 40% progress.
 *
 * Plain server functions (not remote queries) so live-query re-reads bypass
 * the per-request remote-query cache and see fresh progress.
 */
export async function readSessionStatsForPlanIds(planIds: string[]): Promise<Map<string, PlanProgress>> {
    if (!planIds.length) return new Map();
    const db = getDb();

    const sessionFlags = db.$with("session_flags").as(
        db
            .select({
                planId: planSession.planId,
                reached: sql<boolean>`bool_or(${planMovement.status} <> 'not_started')`.as("reached"),
            })
            .from(planSession)
            .leftJoin(planMovement, eq(planMovement.sessionId, planSession.id))
            .where(inArray(planSession.planId, planIds))
            .groupBy(planSession.planId, planSession.id),
    );

    const rows = await db
        .with(sessionFlags)
        .select({
            planId: sessionFlags.planId,
            totalSessions: count(),
            reachedSessions: count(sql`case when ${sessionFlags.reached} then 1 end`),
        })
        .from(sessionFlags)
        .groupBy(sessionFlags.planId);

    return new Map(rows.map((row) => [row.planId, row]));
}

type DbExecutor = Database | Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * Whether the trainee has started this plan at all. All three signals are
 * needed: a completed session resets its movements to `not_started` and
 * clears `startDate`, but its `planSessionHistory` rows remain.
 */
export async function readPlanHasStarted(planId: string, executor: DbExecutor = getDb()): Promise<boolean> {
    const [[historyRow], [startedSession], [startedMovement]] = await Promise.all([
        executor.select({ value: count() }).from(planSessionHistory).where(eq(planSessionHistory.planId, planId)),
        executor
            .select({ id: planSession.id })
            .from(planSession)
            .where(and(eq(planSession.planId, planId), isNotNull(planSession.startDate)))
            .limit(1),
        executor
            .select({ id: planMovement.id })
            .from(planMovement)
            .innerJoin(planSession, eq(planMovement.sessionId, planSession.id))
            .where(
                and(
                    eq(planSession.planId, planId),
                    or(ne(planMovement.status, "not_started"), isNotNull(planMovement.startedAt)),
                ),
            )
            .limit(1),
    ]);

    return (historyRow?.value ?? 0) > 0 || !!startedSession || !!startedMovement;
}

// plan detail: sessions ordered by week/position with their movements attached
export async function readPlanSessionsWithMovements(planId: string): Promise<PlanSessionDetail[]> {
    const db = getDb();

    const sessionRows = await db
        .select({ ...getColumns(planSession) })
        .from(planSession)
        .where(eq(planSession.planId, planId))
        .orderBy(planSession.position);

    if (!sessionRows.length) return [];

    const movementRows = await db
        .select({ ...getColumns(planMovement), name: movement.name })
        .from(planMovement)
        .innerJoin(movement, eq(planMovement.movementId, movement.id))
        .where(
            inArray(
                planMovement.sessionId,
                sessionRows.map((s) => s.id),
            ),
        )
        .orderBy(planMovement.position);

    const movements = new Map<string, PlanMovementDetail[]>();
    for (const row of movementRows) {
        movements.set(row.sessionId, [...(movements.get(row.sessionId) ?? []), row]);
    }

    return sessionRows.map((session) => ({
        ...session,
        movements: movements.get(session.id) ?? [],
    }));
}

// plan detail: meals ordered by day/position
export async function readPlanMealsOf(planId: string): Promise<PlanMeal[]> {
    return getDb()
        .select({ ...getColumns(planMeal) })
        .from(planMeal)
        .where(eq(planMeal.planId, planId))
        .orderBy(planMeal.dayOfWeek, planMeal.position);
}
