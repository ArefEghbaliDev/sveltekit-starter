import { error, redirect } from "@sveltejs/kit";
import { and, count, eq } from "drizzle-orm";
import { getDb, planMovement, planSession, planSessionHistory } from "@fitness/db";
import type { PageServerLoad } from "./$types";
import { getLatestPlan } from "#lib/server/plan.ts";

export const load = (async ({ locals }) => {
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();
    const latestPlan = await getLatestPlan(db, locals.user.id);

    if (!latestPlan || !latestPlan.completedAt) redirect(303, "/workout");

    const [[sessionsRow], [movementsRow], [completedRow]] = await Promise.all([
        db.select({ value: count() }).from(planSession).where(eq(planSession.planId, latestPlan.id)),
        db
            .select({ value: count() })
            .from(planMovement)
            .innerJoin(planSession, eq(planSession.id, planMovement.sessionId))
            .where(eq(planSession.planId, latestPlan.id)),
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, latestPlan.id), eq(planSessionHistory.archived, false))),
    ]);

    const totalSessions = completedRow?.value ?? (sessionsRow?.value ?? 0) * latestPlan.duration;

    return {
        plan: {
            id: latestPlan.id,
            title: latestPlan.title,
            weeks: latestPlan.duration,
        },
        stats: {
            totalSessions,
            totalMovements: (movementsRow?.value ?? 0) * latestPlan.duration,
        },
    };
}) satisfies PageServerLoad;
