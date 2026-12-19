import { error } from "@sveltejs/kit";
import { command, getRequestEvent, query } from "$app/server";
import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import {
    getDb,
    notifyChanged,
    plan,
    planMovement,
    planSession,
    planSessionHistory,
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    type Database,
} from "@fitness/db";
import { getActivePlan } from "#lib/server/plan.ts";
import { getActiveWorkout, getWorkoutMovement } from "#lib/server/workout.ts";
import { movementParamsSchema, type WorkoutMovementStatus } from "./types.ts";
import { toMovementStatus } from "./utils.ts";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

async function notifyProgress(coachId: string) {
    // Best-effort: the movement change is already saved, so a notification failure must not fail it.
    try {
        await notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, coachId);
    } catch (notifyError) {
        console.error("failed to notify coach about trainee progress", notifyError);
    }
}

async function resolveCurrentSession(tx: Transaction, planId: string) {
    const [[sessionsRow], [completedRow]] = await Promise.all([
        tx.select({ value: count() }).from(planSession).where(eq(planSession.planId, planId)),
        tx
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, planId), eq(planSessionHistory.archived, false))),
    ]);

    const sessionsPerWeek = sessionsRow?.value ?? 0;
    if (sessionsPerWeek === 0) return null;

    const completedCount = completedRow?.value ?? 0;
    const position = (completedCount % sessionsPerWeek) + 1;

    const [session] = await tx
        .select({
            id: planSession.id,
            startDate: planSession.startDate,
        })
        .from(planSession)
        .where(and(eq(planSession.planId, planId), eq(planSession.position, position)))
        .orderBy(asc(planSession.position))
        .limit(1)
        .for("update");

    if (!session) return null;

    return { sessionsPerWeek, completedCount, position, session };
}

export const getActiveWorkoutFn = query(async () => {
    const { locals } = getRequestEvent();
    if (!locals.user) error(401, "Unauthorized");

    return getActiveWorkout(locals.user.id);
});

export const getWorkoutMovementFn = query(movementParamsSchema, async ({ movementId }) => {
    const { locals } = getRequestEvent();
    if (!locals.user) error(401, "Unauthorized");

    return getWorkoutMovement(locals.user.id, movementId);
});

export const startMovement = command(movementParamsSchema, async ({ movementId }) => {
    const { locals } = getRequestEvent();
    if (!locals.user) error(401, "Unauthorized");

    const traineeId = locals.user.id;
    const db = getDb();
    const currentPlan = await getActivePlan(db, traineeId);

    if (!currentPlan) error(404, "حرکت پیدا نشد");

    let changed = false;

    const result = await db.transaction(async (tx) => {
        const current = await resolveCurrentSession(tx, currentPlan.id);

        if (!current) error(404, "جلسه پیدا نشد");

        const { session } = current;

        const [movementRow] = await tx
            .select({
                id: planMovement.id,
                status: planMovement.status,
                startedAt: planMovement.startedAt,
                completedAt: planMovement.completedAt,
            })
            .from(planMovement)
            .where(and(eq(planMovement.id, movementId), eq(planMovement.sessionId, session.id)))
            .limit(1)
            .for("update");

        if (!movementRow) error(404, "حرکت پیدا نشد");

        const currentStatus = toMovementStatus(movementRow.status);

        if (currentStatus === "completed") {
            const startedAt = movementRow.startedAt ?? movementRow.completedAt ?? new Date();

            return {
                startedAt: startedAt.toISOString(),
                status: currentStatus,
                serverNow: Date.now(),
            };
        }

        const startedAt = movementRow.startedAt ?? new Date();

        if (!movementRow.startedAt || currentStatus !== "in_progress") {
            await tx.update(planMovement).set({ startedAt, status: "in_progress" }).where(eq(planMovement.id, movementRow.id));
            changed = true;
        }

        if (!session.startDate) {
            await tx.update(planSession).set({ startDate: startedAt }).where(eq(planSession.id, session.id));
            changed = true;
        }

        return {
            startedAt: startedAt.toISOString(),
            status: "in_progress" satisfies WorkoutMovementStatus,
            serverNow: Date.now(),
        };
    });

    if (changed) await notifyProgress(currentPlan.coachId);

    return result;
});

export const completeMovement = command(movementParamsSchema, async ({ movementId }) => {
    const { locals } = getRequestEvent();
    if (!locals.user) error(401, "Unauthorized");

    const traineeId = locals.user.id;
    const db = getDb();
    const currentPlan = await getActivePlan(db, traineeId);

    if (!currentPlan) error(404, "حرکت پیدا نشد");

    let changed = false;

    const result = await db.transaction(async (tx) => {
        const current = await resolveCurrentSession(tx, currentPlan.id);

        if (!current) error(404, "جلسه پیدا نشد");

        const { session, sessionsPerWeek, completedCount } = current;

        const [movementRow] = await tx
            .select({
                id: planMovement.id,
                status: planMovement.status,
                startedAt: planMovement.startedAt,
                completedAt: planMovement.completedAt,
                durationSec: planMovement.durationSec,
            })
            .from(planMovement)
            .where(and(eq(planMovement.id, movementId), eq(planMovement.sessionId, session.id)))
            .limit(1)
            .for("update");

        if (!movementRow) error(404, "حرکت پیدا نشد");

        if (movementRow.completedAt) {
            const [remaining] = await tx
                .select({ id: planMovement.id })
                .from(planMovement)
                .where(
                    and(
                        eq(planMovement.sessionId, session.id),
                        ne(planMovement.id, movementRow.id),
                        ne(planMovement.status, "completed"),
                    ),
                )
                .orderBy(asc(planMovement.position))
                .limit(1);

            return {
                completedAt: movementRow.completedAt.toISOString(),
                durationSec: movementRow.durationSec ?? 0,
                sessionId: session.id,
                sessionCompleted: !remaining,
                planCompleted: false,
                nextMovementId: remaining?.id ?? null,
                serverNow: Date.now(),
            };
        }

        if (!movementRow.startedAt) error(400, "ابتدا حرکت را شروع کن");

        const completedAt = new Date();
        const durationSec = Math.max(0, Math.round((completedAt.getTime() - movementRow.startedAt.getTime()) / 1000));

        await tx
            .update(planMovement)
            .set({ completedAt, durationSec, status: "completed" })
            .where(eq(planMovement.id, movementRow.id));
        changed = true;

        const [remaining] = await tx
            .select({ id: planMovement.id })
            .from(planMovement)
            .where(
                and(
                    eq(planMovement.sessionId, session.id),
                    ne(planMovement.id, movementRow.id),
                    ne(planMovement.status, "completed"),
                ),
            )
            .orderBy(asc(planMovement.position))
            .limit(1);

        if (remaining) {
            return {
                completedAt: completedAt.toISOString(),
                durationSec,
                sessionId: session.id,
                sessionCompleted: false,
                planCompleted: false,
                nextMovementId: remaining.id,
                serverNow: Date.now(),
            };
        }

        const [totals] = await tx
            .select({
                total: sql<number>`coalesce(sum(${planMovement.durationSec}), 0)`.mapWith(Number),
            })
            .from(planMovement)
            .where(eq(planMovement.sessionId, session.id));

        await tx.insert(planSessionHistory).values({
            planId: currentPlan.id,
            sessionId: session.id,
            completedAt,
            durationSec: totals?.total ?? 0,
            archived: false,
        });

        // The same session repeats next week, so reset it for its next occurrence.
        await tx
            .update(planMovement)
            .set({
                status: "not_started",
                startedAt: null,
                completedAt: null,
                durationSec: null,
            })
            .where(eq(planMovement.sessionId, session.id));

        await tx
            .update(planSession)
            .set({ startDate: null, endDate: null, durationSec: null })
            .where(eq(planSession.id, session.id));

        const planCompleted = completedCount + 1 >= sessionsPerWeek * currentPlan.duration;

        if (planCompleted) {
            await tx.update(plan).set({ completedAt }).where(eq(plan.id, currentPlan.id));
        }

        return {
            completedAt: completedAt.toISOString(),
            durationSec,
            sessionId: session.id,
            sessionCompleted: true,
            planCompleted,
            nextMovementId: null,
            serverNow: Date.now(),
        };
    });

    if (changed) await notifyProgress(currentPlan.coachId);

    return result;
});
