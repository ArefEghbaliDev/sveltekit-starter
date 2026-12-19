import { error } from "@sveltejs/kit";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { z } from "zod/v4";
import {
    category,
    getDb,
    movement,
    movementCategory,
    plan,
    planMovement,
    planSession,
    planSessionHistory,
    video,
    type Database,
} from "@fitness/db";
import { isPublicVideoKey } from "@fitness/storage";
import { getActivePlan } from "#lib/server/plan.ts";
import type { ActiveWorkout, PlanCompletionState, SessionSummary, WorkoutMovementDetail } from "#lib/features/workout/types.ts";
import { toMovementStatus } from "#lib/features/workout/utils.ts";

const uuidSchema = z.uuid();
const HISTORY_LIMIT = 20;

/** Returns the video id prefix of an object key like `{videoId}/video.mp4`. */
function videoIdFromUrl(videoUrl: string | null): string | null {
    if (!videoUrl?.endsWith("/video.mp4")) return null;

    const id = videoUrl.split("/")[0];
    return id && uuidSchema.safeParse(id).success ? id : null;
}

async function getSessionHistory(
    db: Database,
    planId: string,
    sessionsPerWeek: number,
    completedCount: number,
): Promise<SessionSummary[]> {
    if (sessionsPerWeek === 0 || completedCount === 0) return [];

    const rows = await db
        .select({
            id: planSessionHistory.id,
            planId: planSessionHistory.planId,
            sessionId: planSessionHistory.sessionId,
            name: planSession.name,
            position: planSession.position,
            durationSec: planSessionHistory.durationSec,
            completedAt: planSessionHistory.completedAt,
        })
        .from(planSessionHistory)
        .innerJoin(planSession, eq(planSession.id, planSessionHistory.sessionId))
        .where(and(eq(planSessionHistory.planId, planId), eq(planSessionHistory.archived, false)))
        .orderBy(desc(planSessionHistory.completedAt), desc(planSessionHistory.createdAt))
        .limit(HISTORY_LIMIT);

    return rows.map((row, index) => {
        // The newest row is the last completion, so walk backwards from completedCount.
        const completionIndex = Math.max(0, completedCount - 1 - index);
        return {
            ...row,
            weekNumber: Math.floor(completionIndex / sessionsPerWeek) + 1,
        };
    });
}

export async function getActiveWorkout(traineeId: string): Promise<ActiveWorkout> {
    const db = getDb();
    const currentPlan = await getActivePlan(db, traineeId);

    if (!currentPlan) return { state: "no_plan" };

    const [[sessionsRow], [completedRow]] = await Promise.all([
        db.select({ value: count() }).from(planSession).where(eq(planSession.planId, currentPlan.id)),
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, currentPlan.id), eq(planSessionHistory.archived, false))),
    ]);

    const sessionsPerWeek = sessionsRow?.value ?? 0;
    const completedCount = completedRow?.value ?? 0;
    const totalCompletionsNeeded = sessionsPerWeek * currentPlan.duration;

    const history = await getSessionHistory(db, currentPlan.id, sessionsPerWeek, completedCount);

    const completion: PlanCompletionState = {
        sessionsPerWeek,
        completedCount,
        totalCompletionsNeeded,
        currentWeek: sessionsPerWeek > 0 ? Math.floor(completedCount / sessionsPerWeek) + 1 : 0,
        currentSessionPosition: sessionsPerWeek > 0 ? (completedCount % sessionsPerWeek) + 1 : 0,
        isPlanComplete: completedCount >= totalCompletionsNeeded,
    };

    if (sessionsPerWeek === 0 || completion.isPlanComplete) {
        return { state: "completed", history };
    }

    const [session] = await db
        .select({
            id: planSession.id,
            name: planSession.name,
            position: planSession.position,
            startDate: planSession.startDate,
        })
        .from(planSession)
        .where(and(eq(planSession.planId, currentPlan.id), eq(planSession.position, completion.currentSessionPosition)))
        .orderBy(asc(planSession.position))
        .limit(1);

    if (!session) return { state: "completed", history };

    const movements = await db
        .select({
            id: planMovement.id,
            name: movement.name,
            position: planMovement.position,
            sets: planMovement.sets,
            reps: planMovement.reps,
            status: planMovement.status,
            durationSec: planMovement.durationSec,
            supersetGroup: planMovement.supersetGroup,
        })
        .from(planMovement)
        .innerJoin(movement, eq(movement.id, planMovement.movementId))
        .where(eq(planMovement.sessionId, session.id))
        .orderBy(asc(planMovement.position));

    const normalizedMovements = movements.map((item) => ({
        ...item,
        status: toMovementStatus(item.status),
    }));

    const target =
        normalizedMovements.find((item) => item.status === "in_progress") ??
        normalizedMovements.find((item) => item.status !== "completed");

    const label: "شروع برنامه" | "ادامه برنامه" = session.position === 1 && !session.startDate ? "شروع برنامه" : "ادامه برنامه";

    return {
        state: "active",
        session: {
            id: session.id,
            name: session.name,
            position: session.position,
            weekNumber: completion.currentWeek,
            startedAt: session.startDate,
        },
        movements: normalizedMovements,
        progress: {
            completed: normalizedMovements.filter((item) => item.status === "completed").length,
            total: normalizedMovements.length,
        },
        completion,
        cta: {
            label,
            href: target ? `/workout/${target.id}` : null,
        },
        history,
    };
}

export async function getWorkoutMovement(traineeId: string, planMovementId: string): Promise<WorkoutMovementDetail> {
    const db = getDb();
    const currentPlan = await getActivePlan(db, traineeId);

    if (!currentPlan) error(404, "حرکت پیدا نشد");

    const [[sessionsRow], [completedRow]] = await Promise.all([
        db.select({ value: count() }).from(planSession).where(eq(planSession.planId, currentPlan.id)),
        db
            .select({ value: count() })
            .from(planSessionHistory)
            .where(and(eq(planSessionHistory.planId, currentPlan.id), eq(planSessionHistory.archived, false))),
    ]);

    const sessionsPerWeek = sessionsRow?.value ?? 0;

    if (sessionsPerWeek === 0) error(404, "حرکت پیدا نشد");

    const completedCount = completedRow?.value ?? 0;
    const currentPosition = (completedCount % sessionsPerWeek) + 1;

    const [row] = await db
        .select({
            id: planMovement.id,
            sessionId: planSession.id,
            sessionName: planSession.name,
            sessionPosition: planSession.position,
            libraryMovementId: movement.id,
            name: movement.name,
            description: movement.description,
            videoUrl: movement.videoUrl,
            thumbnail: movement.thumbnail,
            sets: planMovement.sets,
            reps: planMovement.reps,
            status: planMovement.status,
            startedAt: planMovement.startedAt,
            completedAt: planMovement.completedAt,
            durationSec: planMovement.durationSec,
            supersetGroup: planMovement.supersetGroup,
        })
        .from(planMovement)
        .innerJoin(planSession, eq(planSession.id, planMovement.sessionId))
        .innerJoin(plan, eq(plan.id, planSession.planId))
        .innerJoin(movement, eq(movement.id, planMovement.movementId))
        .where(
            and(
                eq(planMovement.id, planMovementId),
                eq(plan.id, currentPlan.id),
                eq(plan.traineeId, traineeId),
                eq(plan.type, "workout"),
                eq(planSession.position, currentPosition),
            ),
        )
        .limit(1);

    if (!row) error(404, "حرکت پیدا نشد");

    const isReadOnly = false;

    const [categories, sessionMovements] = await Promise.all([
        db
            .select({ name: category.name })
            .from(movementCategory)
            .innerJoin(category, eq(category.id, movementCategory.categoryId))
            .where(eq(movementCategory.movementId, row.libraryMovementId))
            .orderBy(asc(category.name)),
        db
            .select({
                id: planMovement.id,
                name: movement.name,
                position: planMovement.position,
                sets: planMovement.sets,
                reps: planMovement.reps,
                status: planMovement.status,
            })
            .from(planMovement)
            .innerJoin(movement, eq(movement.id, planMovement.movementId))
            .where(eq(planMovement.sessionId, row.sessionId))
            .orderBy(asc(planMovement.position)),
    ]);

    const currentIndex = sessionMovements.findIndex((item) => item.id === row.id);
    const normalizedStatus = toMovementStatus(row.status);

    const nextMovement = isReadOnly
        ? null
        : (sessionMovements.slice(currentIndex + 1).find((item) => toMovementStatus(item.status) !== "completed") ?? null);

    const isPublicVideo = Boolean(row.videoUrl && isPublicVideoKey(row.videoUrl));
    const videoId = isPublicVideo ? null : videoIdFromUrl(row.videoUrl);
    let readyVideoId: string | null = null;

    if (videoId) {
        const [ready] = await db
            .select({ id: video.id })
            .from(video)
            .where(and(eq(video.id, videoId), eq(video.movementId, row.libraryMovementId), eq(video.status, "ready")))
            .limit(1);
        readyVideoId = ready?.id ?? null;
    }

    return {
        movement: {
            id: row.id,
            name: row.name,
            description: row.description,
            categories: categories.map((item) => item.name),
            sets: row.sets,
            reps: row.reps,
            status: normalizedStatus,
            startedAt: row.startedAt,
            completedAt: row.completedAt,
            durationSec: row.durationSec,
            supersetGroup: row.supersetGroup,
        },
        session: {
            id: row.sessionId,
            name: row.sessionName,
            position: row.sessionPosition,
            endedAt: null,
        },
        isReadOnly,
        progress: {
            completed: sessionMovements.filter((item) => toMovementStatus(item.status) === "completed").length,
            total: sessionMovements.length,
            index: currentIndex === -1 ? 0 : currentIndex + 1,
        },
        nextMovement: nextMovement
            ? {
                  id: nextMovement.id,
                  name: nextMovement.name,
                  sets: nextMovement.sets,
                  reps: nextMovement.reps,
              }
            : null,
        videoId: readyVideoId,
        isPublicVideo,
        hasThumbnail: Boolean(row.thumbnail),
        serverNow: Date.now(),
    };
}
