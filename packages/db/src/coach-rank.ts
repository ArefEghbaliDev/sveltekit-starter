import { and, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import { coach, plan, trainee } from "./schema.ts";

/**
 * One row per coach that can be ranked, with the coach's global rank.
 *
 * A coach is eligible only when they have at least three trainees and at least
 * one completed plan. Ranks are shown only once at least ten coaches are
 * eligible; below that every rank is null, because being #1 in a tiny pool is
 * meaningless. Eligible coaches are ordered by completed plans, then trainee
 * count, with the earliest coach winning any remaining tie.
 */
export function coachRankSubquery(db: Database) {
    const traineeCounts = db
        .select({
            coachId: trainee.coachId,
            traineeCount: count().as("trainee_count"),
        })
        .from(trainee)
        .groupBy(trainee.coachId)
        .as("trainee_counts");

    const completedPlanCounts = db
        .select({
            coachId: plan.coachId,
            completedPlanCount: count().as("completed_plan_count"),
        })
        .from(plan)
        // Plans ended by a disconnect are not completions.
        .where(and(isNotNull(plan.completedAt), isNull(plan.endedReason)))
        .groupBy(plan.coachId)
        .as("completed_plan_counts");

    return db
        .select({
            coachId: coach.id,
            rank: sql<number | null>`case
                when count(*) over () >= 10 then (row_number() over (
                    order by ${completedPlanCounts.completedPlanCount} desc,
                             ${traineeCounts.traineeCount} desc,
                             ${coach.createdAt} asc,
                             ${coach.id} asc
                ))::int
                else null
            end`.as("rank"),
        })
        .from(coach)
        .innerJoin(traineeCounts, eq(traineeCounts.coachId, coach.id))
        .innerJoin(completedPlanCounts, eq(completedPlanCounts.coachId, coach.id))
        .where(sql`${traineeCounts.traineeCount} >= 3`)
        .as("coach_ranks");
}

/** The coach's global rank, or null when the coach is not eligible for one. */
export async function getCoachRank(db: Database, coachId: string): Promise<number | null> {
    const ranks = coachRankSubquery(db);

    const [row] = await db.select({ rank: ranks.rank }).from(ranks).where(eq(ranks.coachId, coachId)).limit(1);

    return row?.rank ?? null;
}
