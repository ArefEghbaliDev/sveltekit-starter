import { command, getRequestEvent, query } from "$app/server";
import { error } from "@sveltejs/kit";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL,
    coachTraineeRequest,
    disconnectTraineeFromCoach,
    getDb,
    notifyChanged,
    plan,
    planRequest,
    planSession,
    subscribeToChanged,
    trainee,
    TRAINEE_STATUS_CHANGED_CHANNEL,
    user,
} from "@fitness/db";
import { and, count, desc, eq, getColumns, inArray, isNull, sql } from "drizzle-orm";
import type { TraineeListItem, TraineePlanSummary, PlanRequestDetail } from "@fitness/schema";
import type { PendingTraineeRequest } from "./types";
import z from "zod/v4";
import { createVideoStorage } from "#lib/server/storage.ts";
import { VIDEO_PRESIGN_TTL } from "@fitness/storage";
import { readSessionStatsForPlanIds } from "#lib/server/plan-progress.ts";
import { assignTraineePayloadSchema, suspendTraineePayloadSchema } from "./types";
import { assertActiveSubscription } from "#lib/server/subscription-access.ts";

const traineeColumns = {
    id: trainee.id,
    name: user.name,
    image: user.image,
    gender: trainee.gender,
    province: trainee.province,
    city: trainee.city,
    createdAt: trainee.createdAt,
    onboardingInfo: {
        height: trainee.height,
        weight: trainee.weight,
        experience: trainee.experience,
        availability: trainee.availability,
        goal: trainee.goal,
    },
};

function toPlanSummary(
    planRow: Pick<typeof plan.$inferSelect, "id" | "title" | "type" | "createdAt">,
    progress: TraineePlanSummary["progress"],
): TraineePlanSummary {
    return {
        id: planRow.id,
        title: planRow.title,
        type: planRow.type,
        createdAt: planRow.createdAt,
        progress,
    };
}

async function readPendingTraineeRequests(coachId: string): Promise<PendingTraineeRequest[]> {
    const rows = await getDb()
        .select({
            id: coachTraineeRequest.id,
            traineeId: coachTraineeRequest.traineeId,
            status: coachTraineeRequest.status,
            createdAt: coachTraineeRequest.createdAt,
            name: user.name,
            image: user.image,
            city: trainee.city,
            province: trainee.province,
            goal: trainee.goal,
        })
        .from(coachTraineeRequest)
        .innerJoin(trainee, eq(trainee.id, coachTraineeRequest.traineeId))
        .innerJoin(user, eq(user.id, trainee.id))
        .where(and(eq(coachTraineeRequest.coachId, coachId), eq(coachTraineeRequest.status, "pending")))
        .orderBy(desc(coachTraineeRequest.createdAt));

    return rows;
}

function pendingTraineeRequestsSignature(rows: PendingTraineeRequest[]) {
    return rows.map((row) => row.id).join(",");
}

export const getPendingTraineeRequests = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;
    let current = await readPendingTraineeRequests(coachId);
    yield current;

    const subscription = subscribeToChanged(coachId, [COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readPendingTraineeRequests(coachId);

            if (pendingTraineeRequestsSignature(next) !== pendingTraineeRequestsSignature(current)) {
                current = next;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});

export const acceptTraineeRequest = command(assignTraineePayloadSchema, async ({ traineeId }) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const userId = locals.user.id;
    const db = getDb();

    // Verify a pending request exists from this trainee to this coach.
    const [request] = await db
        .select({ id: coachTraineeRequest.id })
        .from(coachTraineeRequest)
        .where(
            and(
                eq(coachTraineeRequest.coachId, userId),
                eq(coachTraineeRequest.traineeId, traineeId),
                eq(coachTraineeRequest.status, "pending"),
            ),
        )
        .limit(1);

    if (!request) error(404, "درخواست في انتظار پیدا نشد");

    await db.transaction(async (tx) => {
        // Only link if the trainee isn't already connected to another coach.
        const [linked] = await tx
            .update(trainee)
            .set({ coachId: userId })
            .where(and(eq(trainee.id, traineeId), isNull(trainee.coachId)))
            .returning({ id: trainee.id });

        if (!linked) error(409, "این ورزشکار از قبل به مربی دیگری وصل شده است");

        await tx.update(coachTraineeRequest).set({ status: "accepted" }).where(eq(coachTraineeRequest.id, request.id));
    });

    // Best-effort: the request is already accepted, so a notification failure must not fail it.
    try {
        await notifyChanged(COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL, userId);
    } catch (notifyError) {
        console.error("failed to notify coach about trainee request", notifyError);
    }
});

export const rejectTraineeRequest = command(assignTraineePayloadSchema, async ({ traineeId }) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [request] = await db
        .select({ id: coachTraineeRequest.id })
        .from(coachTraineeRequest)
        .where(
            and(
                eq(coachTraineeRequest.coachId, locals.user.id),
                eq(coachTraineeRequest.traineeId, traineeId),
                eq(coachTraineeRequest.status, "pending"),
            ),
        )
        .limit(1);

    if (!request) error(404, "درخواست في انتظار پیدا نشد");

    await db.update(coachTraineeRequest).set({ status: "rejected" }).where(eq(coachTraineeRequest.id, request.id));

    // Best-effort: the request is already rejected, so a notification failure must not fail it.
    try {
        await notifyChanged(COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL, locals.user.id);
    } catch (notifyError) {
        console.error("failed to notify coach about trainee request", notifyError);
    }
});

/** Newest active plan per trainee from this coach, in a single query with a window function. */
async function latestPlansForTrainees(coachId: string, traineeIds: string[]) {
    const db = getDb();

    const rankedPlans = db.$with("ranked_plans").as(
        db
            .select({
                ...getColumns(plan),
                rn: sql<number>`row_number() over (partition by ${plan.traineeId} order by ${plan.createdAt} desc)`.as("rn"),
            })
            .from(plan)
            .where(
                and(
                    inArray(plan.traineeId, traineeIds),
                    eq(plan.coachId, coachId),
                    isNull(plan.completedAt),
                    isNull(plan.endedReason),
                ),
            ),
    );

    return db
        .with(rankedPlans)
        .select({
            id: rankedPlans.id,
            traineeId: rankedPlans.traineeId,
            title: rankedPlans.title,
            type: rankedPlans.type,
            createdAt: rankedPlans.createdAt,
        })
        .from(rankedPlans)
        .where(eq(rankedPlans.rn, 1));
}

async function readTrainees(coachId: string): Promise<TraineeListItem[]> {
    const db = getDb();

    // a coach can only list their own trainees
    const traineeRows = await db
        .select(traineeColumns)
        .from(trainee)
        .innerJoin(user, eq(user.id, trainee.id))
        .where(eq(trainee.coachId, coachId))
        .orderBy(desc(trainee.createdAt));

    if (!traineeRows.length) return [];

    const traineeIds = traineeRows.map((t) => t.id);

    const [requestCounts, currentPlanRows] = await Promise.all([
        db
            .select({ traineeId: planRequest.traineeId, pending: count() })
            .from(planRequest)
            .where(
                and(
                    inArray(planRequest.traineeId, traineeIds),
                    eq(planRequest.coachId, coachId),
                    eq(planRequest.status, "pending"),
                ),
            )
            .groupBy(planRequest.traineeId),
        latestPlansForTrainees(coachId, traineeIds),
    ]);

    const progressMap = await readSessionStatsForPlanIds(currentPlanRows.map((p) => p.id));

    const pendingByTrainee = new Map(requestCounts.map((r) => [r.traineeId, r.pending]));
    const currentPlanByTrainee = new Map(currentPlanRows.map((p) => [p.traineeId, p]));

    return traineeRows.map((traineeRow) => {
        const currentPlan = currentPlanByTrainee.get(traineeRow.id);
        return {
            ...traineeRow,
            onboardingInfo: {
                availability: traineeRow.onboardingInfo.availability ?? "",
                experience: traineeRow.onboardingInfo.experience ?? "beginner",
                goal: traineeRow.onboardingInfo.goal ?? "",
                height: traineeRow.onboardingInfo.height ?? 170,
                weight: traineeRow.onboardingInfo.weight ?? 70,
            },
            pendingRequests: pendingByTrainee.get(traineeRow.id) ?? 0,
            currentPlan: currentPlan
                ? toPlanSummary(currentPlan, progressMap.get(currentPlan.id) ?? { totalSessions: 0, reachedSessions: 0 })
                : null,
        };
    });
}

export const getTraineesFn = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;
    let current = await readTrainees(coachId);
    let signature = JSON.stringify(current);
    yield current;

    const subscription = subscribeToChanged(coachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readTrainees(coachId);
            const nextSignature = JSON.stringify(next);

            if (nextSignature !== signature) {
                current = next;
                signature = nextSignature;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});

async function readTraineeDetail(coachId: string, traineeId: string) {
    const db = getDb();

    // 1. trainee info (also the ownership check)
    const trainee = await db.query.trainee.findFirst({
        where: { id: traineeId, coachId },
        columns: {
            id: true,
            province: true,
            city: true,
            is_suspended: true,
            suspension_reason: true,
        },
        with: { user: { columns: { name: true, image: true } } },
    });
    if (!trainee) return null;

    // 2. all of the trainee's plans, newest first, with progress
    const plans = await db
        .select({
            id: plan.id,
            title: plan.title,
            description: plan.description,
            type: plan.type,
            createdAt: plan.createdAt,
            completedAt: plan.completedAt,
            endedReason: plan.endedReason,
            totalSessions: count(planSession.id),
            reachedSessions: count(planSession.startDate), // counts only non-null values
        })
        .from(plan)
        .leftJoin(planSession, eq(planSession.planId, plan.id))
        .where(and(eq(plan.traineeId, traineeId), eq(plan.coachId, coachId)))
        .groupBy(plan.id)
        .orderBy(desc(plan.createdAt));

    // Current = newest active plan; everything else (completed or ended by a
    // disconnect) is history, even when it is the newest plan overall.
    const current = plans.find((p) => p.completedAt === null && p.endedReason === null) ?? null;
    const history = plans.filter((p) => p !== current);

    // 3. current session: the latest session of the current plan that has a start_date
    const currentSession = current
        ? await db.query.planSession.findFirst({
              where: { planId: current.id, startDate: { isNotNull: true } },
              orderBy: { startDate: "desc" },
              columns: { id: true, name: true, position: true, startDate: true },
          })
        : null;

    return {
        trainee: { ...trainee, name: trainee.user!.name, image: trainee.user!.image },
        currentPlan: current ? { ...current, currentSession: currentSession ?? null } : null,
        history,
    };
}

export const getTraineeDetailFn = query.live(assignTraineePayloadSchema, async function* ({ traineeId }) {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;
    let current = await readTraineeDetail(coachId, traineeId);
    let signature = JSON.stringify(current);
    yield current;

    const subscription = subscribeToChanged(coachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readTraineeDetail(coachId, traineeId);
            const nextSignature = JSON.stringify(next);

            if (nextSignature !== signature) {
                current = next;
                signature = nextSignature;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});

async function readTraineesProgressOverview(coachId: string) {
    const db = getDb();

    // one plan per trainee: active (completedAt is null) first, then the most recent
    const currentPlan = db
        .selectDistinctOn([plan.traineeId], {
            id: plan.id,
            traineeId: plan.traineeId,
            title: plan.title,
        })
        .from(plan)
        .where(and(eq(plan.coachId, coachId), eq(plan.type, "workout")))
        .orderBy(plan.traineeId, sql`${plan.completedAt} is not null`, desc(plan.createdAt))
        .as("current_plan");

    const totalSessions = count(planSession.id);
    const reachedSessions = count(planSession.startDate);

    return db
        .select({
            traineeId: trainee.id,
            name: user.name,
            image: user.image,
            planId: currentPlan.id,
            planTitle: currentPlan.title,
            totalSessions,
            reachedSessions,
        })
        .from(currentPlan)
        .innerJoin(trainee, and(eq(trainee.id, currentPlan.traineeId), eq(trainee.coachId, coachId)))
        .innerJoin(user, eq(user.id, trainee.id))
        .innerJoin(planSession, eq(planSession.planId, currentPlan.id))
        .groupBy(currentPlan.id, currentPlan.title, trainee.id, user.name, user.image)
        .orderBy(desc(sql`${reachedSessions}::float / ${totalSessions}`))
        .limit(5);
}

export const getTraineesProgressOverview = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;
    let current = await readTraineesProgressOverview(coachId);
    let signature = JSON.stringify(current);
    yield current;

    const subscription = subscribeToChanged(coachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readTraineesProgressOverview(coachId);
            const nextSignature = JSON.stringify(next);

            if (nextSignature !== signature) {
                current = next;
                signature = nextSignature;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});

export const suspendTraineeFn = command(suspendTraineePayloadSchema, async ({ traineeId, reason }) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const traineeCheck = await db.query.trainee.findFirst({
        where: {
            id: traineeId,
            coachId: locals.user.id,
        },
        columns: { id: true },
    });

    if (!traineeCheck) error(400, "این کاربر ورزشکار این مربی نیست");

    try {
        await db
            .update(trainee)
            .set({
                is_suspended: true,
                suspension_reason: reason,
            })
            .where(and(eq(trainee.id, traineeId), eq(trainee.coachId, locals.user.id)));
    } catch (err) {
        console.error(err);
        error(500, "Server error");
    }

    // Best-effort: the ban is already saved, so a notification failure must not fail it.
    try {
        await notifyChanged(TRAINEE_STATUS_CHANGED_CHANNEL, traineeId);
        await notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, locals.user.id);
    } catch (notifyError) {
        console.error("failed to notify trainee about suspension", notifyError);
    }

    return {
        success: true,
    };
});

export const unbanTraineeFn = command(assignTraineePayloadSchema, async ({ traineeId }) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const traineeCheck = await db.query.trainee.findFirst({
        where: {
            id: traineeId,
            coachId: locals.user.id,
        },
        columns: { id: true },
    });

    if (!traineeCheck) error(400, "این کاربر ورزشکار این مربی نیست");

    try {
        await db
            .update(trainee)
            .set({
                is_suspended: false,
                suspension_reason: null,
            })
            .where(and(eq(trainee.id, traineeId), eq(trainee.coachId, locals.user.id)));
    } catch (err) {
        console.error(err);
        error(500, "Server error");
    }

    // Best-effort: the unban is already saved, so a notification failure must not fail it.
    try {
        await notifyChanged(TRAINEE_STATUS_CHANGED_CHANNEL, traineeId);
        await notifyChanged(COACH_PLAN_PROGRESS_CHANGED_CHANNEL, locals.user.id);
    } catch (notifyError) {
        console.error("failed to notify trainee about unban", notifyError);
    }

    return {
        success: true,
    };
});

export const removeTraineeFn = command(assignTraineePayloadSchema, async ({ traineeId }) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const disconnected = await disconnectTraineeFromCoach(getDb(), {
        traineeId,
        coachId: locals.user.id,
        endedReason: "coach_removed",
    });

    if (!disconnected) error(400, "این کاربر ورزشکار این مربی نیست");

    return {
        success: true,
    };
});

export const getPlanRequestsForTraineeFn = query(z.string(), async (traineeId): Promise<PlanRequestDetail[]> => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    // Verify the trainee belongs to this coach
    const traineeCheck = await db.query.trainee.findFirst({
        where: { id: traineeId, coachId: locals.user.id },
        columns: { id: true },
    });
    if (!traineeCheck) return [];

    const rows = await db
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
        .innerJoin(user, eq(user.id, planRequest.traineeId))
        .where(and(eq(planRequest.traineeId, traineeId), eq(planRequest.coachId, locals.user.id)))
        .orderBy(desc(planRequest.createdAt));

    if (rows.length === 0) return [];

    const storage = createVideoStorage();

    return await Promise.all(
        rows.map(async (row) => {
            const audioUrl = row.audio_note_url
                ? await storage.presignGet(row.audio_note_url, VIDEO_PRESIGN_TTL, storage.bucketOriginal)
                : null;

            const imageUrls = await Promise.all(
                (row.images ?? []).map((key) => storage.presignGet(key, VIDEO_PRESIGN_TTL, storage.bucketOriginal)),
            );

            return { ...row, audio_note_url: audioUrl, images: imageUrls };
        }),
    );
});
