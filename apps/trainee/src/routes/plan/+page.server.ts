import { getRequestEvent } from "$app/server";
import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { coach, coachRankSubquery, getDb, planMovement, planSession, planSessionHistory, user } from "@fitness/db";
import { getActiveDietPlan, getActivePlan, getActivePlanTypes, getPlanHistory } from "#lib/server/plan.ts";
import { and, asc, count, eq } from "drizzle-orm";

export const load: PageServerLoad = async () => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const trainee = await db.query.trainee.findFirst({
        where: { id: locals.user.id },
    });

    if (!trainee) error(404, "Trainee not found");

    // Current = active plans under the trainee's current coach (workout and
    // diet independent). Everything else the trainee ever had is history.
    const [activeWorkout, activeDiet] = await Promise.all([
        getActivePlan(db, locals.user.id),
        getActiveDietPlan(db, locals.user.id),
    ]);

    const activeIds = [activeWorkout, activeDiet].filter((active) => active !== undefined).map((active) => active.id);

    const coachRanks = coachRankSubquery(db);

    const [activePlanTypes, history, coachRows] = await Promise.all([
        getActivePlanTypes(db, locals.user.id),
        getPlanHistory(db, locals.user.id, activeIds),
        trainee.coachId
            ? db
                  .select({
                      id: coach.id,
                      name: user.name,
                      image: user.image,
                      rank: coachRanks.rank,
                  })
                  .from(coach)
                  .innerJoin(user, eq(user.id, coach.id))
                  .leftJoin(coachRanks, eq(coachRanks.coachId, coach.id))
                  .where(eq(coach.id, trainee.coachId))
                  .limit(1)
            : Promise.resolve([]),
    ]);

    const coachCard = coachRows[0] ?? null;
    const hasCoach = !!trainee.coachId;

    if (!activeWorkout) {
        return {
            plan: null,
            dietPlan: activeDiet ?? null,
            sessions: [],
            currentSession: null,
            progress: null,
            coach: coachCard,
            hasCoach,
            city: trainee.city,
            activePlanTypes,
            history,
        };
    }

    const [sessions, [completedRow]] = await Promise.all([
        db
            .select({
                id: planSession.id,
                planId: planSession.planId,
                name: planSession.name,
                position: planSession.position,
                movementCount: count(planMovement.id),
                startDate: planSession.startDate,
            })
            .from(planSession)
            .leftJoin(planMovement, eq(planMovement.sessionId, planSession.id))
            .where(eq(planSession.planId, activeWorkout.id))
            .groupBy(planSession.id)
            .orderBy(asc(planSession.position)),
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, activeWorkout.id), eq(planSessionHistory.archived, false))),
    ]);

    const sessionsPerWeek = sessions.length;
    const completedCount = completedRow?.value ?? 0;
    const totalCompletionsNeeded = sessionsPerWeek * activeWorkout.duration;
    const isPlanComplete = sessionsPerWeek > 0 && completedCount >= totalCompletionsNeeded;
    const currentSessionPosition = isPlanComplete || sessionsPerWeek === 0 ? null : (completedCount % sessionsPerWeek) + 1;

    const currentSession =
        currentSessionPosition === null
            ? null
            : (sessions.find((session) => session.position === currentSessionPosition) ?? null);

    const currentWeek =
        sessionsPerWeek > 0 ? Math.min(Math.floor(completedCount / sessionsPerWeek) + 1, Math.max(1, activeWorkout.duration)) : 1;

    return {
        plan: activeWorkout,
        dietPlan: activeDiet ?? null,
        sessions,
        currentSession,
        progress: {
            completedCount,
            totalCompletionsNeeded,
            currentWeek,
            completionPercent: totalCompletionsNeeded > 0 ? Math.round((completedCount / totalCompletionsNeeded) * 100) : 0,
            isPlanComplete,
        },
        coach: coachCard,
        hasCoach,
        city: trainee.city,
        activePlanTypes,
        history,
    };
};
