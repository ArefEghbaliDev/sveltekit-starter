import { error, fail, redirect } from "@sveltejs/kit";
import { and, asc, count, eq, inArray, min, sql } from "drizzle-orm";
import { category, getDb, movement, movementCategory, plan, planMovement, planSession, planSessionHistory } from "@fitness/db";
import type { Actions, PageServerLoad } from "./$types";
import { getActivePlan, replayActivePlan } from "#lib/server/plan.ts";
import { toMovementStatus } from "#lib/features/workout/utils.ts";
import type { HomeData, PlanSummary } from "#lib/features/home/types.ts";

const DAY_MS = 86_400_000;

export const load = (async ({ locals }): Promise<HomeData> => {
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();
    const activePlan = await getActivePlan(db, locals.user.id);

    if (!activePlan) return { state: "no_plan" };

    const sessions = await db
        .select({
            id: planSession.id,
            name: planSession.name,
            position: planSession.position,
        })
        .from(planSession)
        .where(eq(planSession.planId, activePlan.id))
        .orderBy(asc(planSession.position));

    if (!sessions.length) return { state: "no_plan" };

    const sessionsPerWeek = sessions.length;
    const totalCompletionsNeeded = sessionsPerWeek * activePlan.duration;

    const [[completedRow], [movementTotals], [lifetime]] = await Promise.all([
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, activePlan.id), eq(planSessionHistory.archived, false))),
        db
            .select({ value: count() })
            .from(planMovement)
            .innerJoin(planSession, eq(planSession.id, planMovement.sessionId))
            .where(eq(planSession.planId, activePlan.id)),
        db
            .select({
                totalCompleted: count(planSessionHistory.id),
                firstSessionAt: min(planSessionHistory.completedAt),
            })
            .from(planSessionHistory)
            .innerJoin(plan, eq(plan.id, planSessionHistory.planId))
            .where(and(eq(plan.traineeId, locals.user.id), eq(planSessionHistory.archived, false))),
    ]);

    const completedSessions = completedRow?.value ?? 0;

    const planSummary: PlanSummary = {
        id: activePlan.id,
        title: activePlan.title,
        weeks: activePlan.duration,
        totalSessions: totalCompletionsNeeded,
        completedSessions,
        totalMovements: movementTotals?.value ?? 0,
        completionPercent: totalCompletionsNeeded > 0 ? Math.round((completedSessions / totalCompletionsNeeded) * 100) : 0,
    };

    if (completedSessions >= totalCompletionsNeeded) {
        return { state: "finished", plan: planSummary };
    }

    const currentSession = sessions.find((session) => session.position === (completedSessions % sessionsPerWeek) + 1);

    if (!currentSession) return { state: "finished", plan: planSummary };

    const [[nextMovement], [sessionMovementTotal]] = await Promise.all([
        db
            .select({
                id: planMovement.id,
                movementId: planMovement.movementId,
                name: movement.name,
                position: planMovement.position,
                status: planMovement.status,
            })
            .from(planMovement)
            .innerJoin(movement, eq(movement.id, planMovement.movementId))
            .where(
                and(eq(planMovement.sessionId, currentSession.id), inArray(planMovement.status, ["in_progress", "not_started"])),
            )
            .orderBy(sql`case when ${planMovement.status} = 'in_progress' then 0 else 1 end`, asc(planMovement.position))
            .limit(1),
        db.select({ value: count() }).from(planMovement).where(eq(planMovement.sessionId, currentSession.id)),
    ]);

    const movementCategories = nextMovement
        ? await db
              .select({ name: category.name })
              .from(movementCategory)
              .innerJoin(category, eq(category.id, movementCategory.categoryId))
              .where(eq(movementCategory.movementId, nextMovement.movementId))
              .orderBy(asc(category.name))
        : [];

    const firstSessionAt = lifetime?.firstSessionAt;

    return {
        state: "active",
        plan: planSummary,
        activity: {
            totalCompleted: lifetime?.totalCompleted ?? 0,
            daysSinceFirstSession: firstSessionAt ? Math.floor((Date.now() - new Date(firstSessionAt).getTime()) / DAY_MS) : null,
        },
        session: {
            id: currentSession.id,
            planId: activePlan.id,
            name: currentSession.name,
            position: currentSession.position,
            totalMovements: sessionMovementTotal?.value ?? 0,
            movement: nextMovement
                ? {
                      id: nextMovement.id,
                      name: nextMovement.name,
                      position: nextMovement.position,
                      status: toMovementStatus(nextMovement.status),
                      categories: movementCategories.map((item) => item.name),
                  }
                : null,
        },
    };
}) satisfies PageServerLoad;

export const actions = {
    replayPlan: async ({ locals }) => {
        if (!locals.user) error(401, "Unauthorized");

        const result = await replayActivePlan(locals.user.id);

        if (!result.ok) return fail(400, { message: result.message });

        redirect(303, "/");
    },
} satisfies Actions;
