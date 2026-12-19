import { getRequestEvent, query } from "$app/server";
import {
    getDb,
    movement,
    plan,
    planMeal,
    planMovement,
    planSession,
    planSessionHistory,
    subscribeToChanged,
    TRAINEE_PLANS_CHANGED_CHANNEL,
} from "@fitness/db";
import { error } from "@sveltejs/kit";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { planParamsSchema, sessionParamsSchema } from "./types.ts";
import { createVideoStorage } from "#lib/server/storage.ts";

export const getPlanSessionsFn = query(planParamsSchema, async ({ planId }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [ownedPlan] = await db
        .select({ id: plan.id, duration: plan.duration, completedAt: plan.completedAt })
        .from(plan)
        .where(and(eq(plan.id, planId), eq(plan.traineeId, locals.user.id)))
        .limit(1);

    if (!ownedPlan) error(404, "Plan not found");

    const [sessions, [completedRow]] = await Promise.all([
        db.select().from(planSession).where(eq(planSession.planId, planId)).orderBy(asc(planSession.position)),
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, planId), eq(planSessionHistory.archived, false))),
    ]);

    const sessionsPerWeek = sessions.length;
    const completedCount = completedRow?.value ?? 0;
    const totalCompletionsNeeded = sessionsPerWeek * ownedPlan.duration;
    // An ended plan (completed or closed by a disconnect) has no current session.
    const isPlanComplete = ownedPlan.completedAt !== null || (sessionsPerWeek > 0 && completedCount >= totalCompletionsNeeded);

    const currentSessionId =
        isPlanComplete || sessionsPerWeek === 0
            ? null
            : (sessions.find((session) => session.position === (completedCount % sessionsPerWeek) + 1)?.id ?? null);

    return { sessions, currentSessionId };
});

export const getSessionOverviewFn = query(sessionParamsSchema, async ({ planId, sessionId }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [session] = await db
        .select({
            id: planSession.id,
            name: planSession.name,
            position: planSession.position,
            startDate: planSession.startDate,
            durationSec: planSession.durationSec,
            planDuration: plan.duration,
            planCompletedAt: plan.completedAt,
        })
        .from(planSession)
        .innerJoin(plan, eq(plan.id, planSession.planId))
        .where(and(eq(planSession.id, sessionId), eq(plan.id, planId), eq(plan.traineeId, locals.user.id)))
        .limit(1);

    if (!session) error(404, "Session not found");

    const [[totalSessionsRow], [completedRow], [sessionCompletedRow]] = await Promise.all([
        db.select({ value: count() }).from(planSession).where(eq(planSession.planId, planId)),
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, planId), eq(planSessionHistory.archived, false))),
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(
                and(
                    eq(planSessionHistory.planId, planId),
                    eq(planSessionHistory.sessionId, sessionId),
                    eq(planSessionHistory.archived, false),
                ),
            ),
    ]);

    const sessionsPerWeek = totalSessionsRow?.value ?? 0;
    const completedCount = completedRow?.value ?? 0;
    const totalCompletionsNeeded = sessionsPerWeek * session.planDuration;
    const isPlanComplete = session.planCompletedAt !== null || (sessionsPerWeek > 0 && completedCount >= totalCompletionsNeeded);
    const currentSessionPosition = isPlanComplete || sessionsPerWeek === 0 ? null : (completedCount % sessionsPerWeek) + 1;

    const [current] =
        currentSessionPosition === null
            ? []
            : await db
                  .select({ id: planSession.id, startDate: planSession.startDate })
                  .from(planSession)
                  .where(and(eq(planSession.planId, planId), eq(planSession.position, currentSessionPosition)))
                  .orderBy(asc(planSession.position))
                  .limit(1);

    const isCurrent = current?.id === session.id;
    const action = isCurrent ? (current?.startDate ? "continue" : session.position === 1 ? "start" : null) : null;

    const currentWeek =
        sessionsPerWeek > 0 ? Math.min(Math.floor(completedCount / sessionsPerWeek) + 1, Math.max(1, session.planDuration)) : 1;

    return {
        session: {
            id: session.id,
            name: session.name,
            position: session.position,
            durationSec: session.durationSec,
        },
        totalSessions: sessionsPerWeek,
        totalWeeks: session.planDuration,
        completedCount,
        totalCompletionsNeeded,
        currentWeek,
        currentSessionPosition,
        completionPercent: totalCompletionsNeeded > 0 ? Math.round((completedCount / totalCompletionsNeeded) * 100) : 0,
        isPlanComplete,
        isCurrent,
        sessionCompletedCount: sessionCompletedRow?.value ?? 0,
        action,
    };
});

export const getSessionMovementsFn = query(sessionParamsSchema, async ({ planId, sessionId }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [session] = await db
        .select({ id: planSession.id })
        .from(planSession)
        .innerJoin(plan, eq(plan.id, planSession.planId))
        .where(and(eq(planSession.id, sessionId), eq(plan.id, planId), eq(plan.traineeId, locals.user.id)))
        .limit(1);

    if (!session) error(404, "Session not found");

    const storage = createVideoStorage();

    const rows = await db
        .select({
            id: planMovement.id,
            movementId: planMovement.movementId,
            name: movement.name,
            position: planMovement.position,
            sets: planMovement.sets,
            reps: planMovement.reps,
            status: planMovement.status,
            durationSec: planMovement.durationSec,
            supersetGroup: planMovement.supersetGroup,
            thumbnail: movement.thumbnail,
            videoUrl: movement.videoUrl,
        })
        .from(planMovement)
        .innerJoin(movement, eq(movement.id, planMovement.movementId))
        .where(eq(planMovement.sessionId, session.id))
        .orderBy(asc(planMovement.position));

    return await Promise.all(
        rows.map(async (row) => ({
            ...row,
            thumbnailUrl: row.thumbnail ? await storage.presignGet(row.thumbnail) : null,
            videoUrl: row.videoUrl ? await storage.presignGet(row.videoUrl) : null,
        })),
    );
});

/** Meals of one of the trainee's own diet plans, ordered by day and position. */
export const getPlanMealsFn = query(planParamsSchema, async ({ planId }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [ownedPlan] = await db
        .select({ id: plan.id })
        .from(plan)
        .where(and(eq(plan.id, planId), eq(plan.traineeId, locals.user.id), eq(plan.type, "diet")))
        .limit(1);

    if (!ownedPlan) error(404, "Plan not found");

    return db.select().from(planMeal).where(eq(planMeal.planId, planId)).orderBy(asc(planMeal.dayOfWeek), asc(planMeal.position));
});

/**
 * Emits the trainee's latest plan whenever the coach assigns a new one.
 * The first value is the current state; later values are pushed via Postgres
 * LISTEN/NOTIFY so the UI updates without a refresh.
 */
export const getLatestPlanUpdate = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const traineeId = locals.user.id;

    const readLatestPlan = async () => {
        const [row] = await getDb()
            .select({ id: plan.id, type: plan.type })
            .from(plan)
            .where(eq(plan.traineeId, traineeId))
            .orderBy(desc(plan.createdAt))
            .limit(1);

        return row ?? null;
    };

    let current = await readLatestPlan();
    yield current;

    const subscription = subscribeToChanged(traineeId, [TRAINEE_PLANS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readLatestPlan();

            if (next?.id !== current?.id) {
                current = next;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});
