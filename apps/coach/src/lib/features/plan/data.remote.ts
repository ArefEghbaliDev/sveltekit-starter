import { form, getRequestEvent, query } from "$app/server";
import { error, invalid, redirect } from "@sveltejs/kit";
import z from "zod/v4";
import { queryGetPlansSchema, queryTraineeIdSchema } from "./types";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    coach,
    getDb,
    notifyChanged,
    PLAN_REQUESTS_CHANGED_CHANNEL,
    plan,
    planRequest,
    subscribeToChanged,
    TRAINEE_PLANS_CHANGED_CHANNEL,
    trainee,
    user,
} from "@fitness/db";
import { and, count, desc, eq, getColumns, isNull, SQL } from "drizzle-orm";
import { createVideoStorage } from "#lib/server/storage.ts";
import { readPendingPlanRequests } from "#lib/server/plan-requests.ts";
import { assertActiveSubscription } from "#lib/server/subscription-access.ts";
import {
    readPlanHasStarted,
    readPlanMealsOf,
    readPlanSessionsWithMovements,
    readSessionStatsForPlanIds,
} from "#lib/server/plan-progress.ts";
import { applyPlanUpdate, insertPlanContent, ownsMovements } from "#lib/server/plan-update.ts";
import { VIDEO_PRESIGN_TTL } from "@fitness/storage";
import {
    planComposeSchema,
    planUpdateSchema,
    type APIResponse,
    type Plan,
    type PlanDetail,
    type PlanRequestDetail,
    type PlanType,
} from "@fitness/schema";

export const createPlan = form(planComposeSchema, async (data, issue) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, locals.user.id)).limit(1);

    if (!coachRow) error(403, "این حساب مربی نیست");

    const coachId = coachRow.id;

    const [traineeRow] = await db
        .select({ id: trainee.id })
        .from(trainee)
        .where(and(eq(trainee.id, data.plan.traineeId), eq(trainee.coachId, coachId)))
        .limit(1);

    if (!traineeRow) invalid(issue.plan.traineeId("ورزشکار انتخاب‌شده پیدا نشد"));

    const requestId = data.plan.requestId;

    if (requestId) {
        const [requestRow] = await db
            .select({ id: planRequest.id, traineeId: planRequest.traineeId })
            .from(planRequest)
            .where(and(eq(planRequest.id, requestId), eq(planRequest.coachId, coachId)))
            .limit(1);

        if (!requestRow) invalid(issue.plan.requestId("درخواست پیدا نشد"));
        if (requestRow.traineeId !== data.plan.traineeId)
            invalid(issue.plan.requestId("این درخواست به ورزشکار انتخاب‌شده تعلق ندارد"));
    }

    const movementIds = [
        ...new Set(
            data.plan.type === "workout"
                ? data.sessions.flatMap((session) => session.movements.map((movement) => movement.movementId))
                : [],
        ),
    ];

    if (!(await ownsMovements(db, coachId, movementIds))) invalid("یکی از حرکت‌های انتخاب‌شده در کتابخانه شما نیست");

    const { planId, mediaKeys } = await db.transaction(async (tx) => {
        const [planRow] = await tx
            .insert(plan)
            .values({
                coachId,
                traineeId: data.plan.traineeId,
                requestId: requestId ?? null,
                title: data.plan.title,
                description: data.plan.description?.trim() || null,
                type: data.plan.type,
                duration: data.plan.duration,
            })
            .returning({ id: plan.id });

        await insertPlanContent(tx, planRow.id, data.plan.type, data.sessions, data.meals);

        const mediaKeys: string[] = [];

        if (requestId) {
            // Capture the request's media keys, then delete the request row. The
            // plan's requestId is nulled automatically (onDelete: set null).
            const [requestRow] = await tx
                .select({ audio: planRequest.audio_note_url, images: planRequest.images })
                .from(planRequest)
                .where(and(eq(planRequest.id, requestId), eq(planRequest.coachId, coachId)))
                .limit(1);

            if (requestRow) {
                if (requestRow.audio) mediaKeys.push(requestRow.audio);
                if (requestRow.images) mediaKeys.push(...requestRow.images);
            }

            await tx.delete(planRequest).where(and(eq(planRequest.id, requestId), eq(planRequest.coachId, coachId)));
        }

        return { planId: planRow.id, mediaKeys };
    });

    // Best-effort cleanup of the request's uploaded media; a failure here must
    // never fail an already-created plan (orphaned objects are a minor leak).
    if (mediaKeys.length) {
        const storage = createVideoStorage();
        const results = await Promise.allSettled(mediaKeys.map((key) => storage.remove(key, storage.bucketOriginal)));
        for (const result of results) {
            if (result.status === "rejected") {
                console.error("failed to remove plan-request media", result.reason);
            }
        }
    }

    // Best-effort: the plan is already created, so a notification failure must not fail it.
    if (requestId) {
        try {
            await notifyChanged(PLAN_REQUESTS_CHANGED_CHANNEL, coachId);
        } catch (notifyError) {
            console.error("failed to notify plan-request change", notifyError);
        }
    }

    try {
        await notifyChanged(TRAINEE_PLANS_CHANGED_CHANNEL, data.plan.traineeId);
    } catch (notifyError) {
        console.error("failed to notify trainee about plan assignment", notifyError);
    }

    redirect(303, `/plans/${planId}`);
});

export const updatePlan = form(planUpdateSchema, async (data, issue) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const outcome = await applyPlanUpdate(locals.user.id, data);

    if (!outcome.ok) {
        if ("status" in outcome) error(404, "Plan not found");
        else if (outcome.field === "planId") invalid(issue.planId(outcome.message));
        else if (outcome.field === "sessions") invalid(issue.sessions(outcome.message));
        else if (outcome.field === "meals") invalid(issue.meals(outcome.message));
        else invalid(outcome.message);
    }

    try {
        await notifyChanged(TRAINEE_PLANS_CHANGED_CHANNEL, outcome.traineeId);
    } catch (notifyError) {
        console.error("failed to notify trainee about plan update", notifyError);
    }

    redirect(303, `/plans/${outcome.planId}`);
});

export const getPlanRequestFn = query(z.string().nullable(), async (requestId): Promise<PlanRequestDetail | null> => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!requestId || !z.uuid().safeParse(requestId).success) return null;
    if (!locals.user) error(401, "Unauthorized");

    const [row] = await getDb()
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
        .innerJoin(trainee, eq(trainee.id, planRequest.traineeId))
        .innerJoin(user, eq(user.id, trainee.id))
        .where(and(eq(planRequest.id, requestId), eq(planRequest.coachId, locals.user.id)))
        .limit(1);

    if (!row) return null;

    const storage = createVideoStorage();

    const audioUrl = row.audio_note_url
        ? await storage.presignGet(row.audio_note_url, VIDEO_PRESIGN_TTL, storage.bucketOriginal)
        : null;

    const imageUrls = await Promise.all(
        (row.images ?? []).map((key) => storage.presignGet(key, VIDEO_PRESIGN_TTL, storage.bucketOriginal)),
    );

    return { ...row, audio_note_url: audioUrl, images: imageUrls };
});

/** Types of plans the trainee has not marked as completed, scoped to the coach's own trainees. */
export const getTraineeActivePlanTypesFn = query(queryTraineeIdSchema, async (traineeId): Promise<PlanType[]> => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!traineeId || !z.uuid().safeParse(traineeId).success) return [];
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [traineeRow] = await db
        .select({ id: trainee.id })
        .from(trainee)
        .where(and(eq(trainee.id, traineeId), eq(trainee.coachId, locals.user.id)))
        .limit(1);

    if (!traineeRow) return [];

    const rows = await db
        .selectDistinct({ type: plan.type })
        .from(plan)
        .where(
            and(
                eq(plan.traineeId, traineeId),
                eq(plan.coachId, locals.user.id),
                isNull(plan.completedAt),
                isNull(plan.endedReason),
            ),
        );

    return rows.map((row) => row.type);
});

export const getPlansByTypeFn = query(queryGetPlansSchema, async ({ limit = 10, page, type }): Promise<APIResponse<Plan[]>> => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const offset = (safePage - 1) * safeLimit;

    const coachScope = eq(plan.coachId, locals.user.id);

    const where: SQL | undefined = type === "all" ? coachScope : and(coachScope, eq(plan.type, type));

    const [data, [{ total }]] = await Promise.all([
        db
            .select({ ...getColumns(plan), traineeName: user.name })
            .from(plan)
            .innerJoin(user, eq(user.id, plan.traineeId))
            .where(where)
            .orderBy(desc(plan.createdAt)) // stable ordering is important for pagination
            .limit(safeLimit)
            .offset(offset),

        db.select({ total: count() }).from(plan).where(where),
    ]);

    return {
        data,
        pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages: Math.ceil(total / safeLimit),
            hasNextPage: safePage * safeLimit < total,
            hasPrevPage: safePage > 1,
        },
    };
});

/**
 * Aggregated session progress for the given plan ids, in a single grouped query.
 * A session counts as "reached" once the trainee starts it (any movement status
 * beyond "not_started"), so being on session 4 of 10 gives 40% progress.
 */
export const getSessionStatsForPlanIds = query(z.array(z.uuid()), async (planIds) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    return readSessionStatsForPlanIds(planIds);
});

/** Ownership check shared by the plan-content queries: only the plan's own coach may read it. */
async function assertOwnPlan(planId: string) {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const [row] = await getDb().select({ coachId: plan.coachId }).from(plan).where(eq(plan.id, planId)).limit(1);

    if (!row || row.coachId !== locals.user.id) error(404, "Plan not found");
}

// plan detail: sessions ordered by week/position with their movements attached
export const getPlanSessionsWithMovements = query(z.uuid(), async (planId) => {
    await assertOwnPlan(planId);
    return readPlanSessionsWithMovements(planId);
});

// plan detail: meals ordered by day/position
export const getPlanMealsOf = query(z.uuid(), async (planId) => {
    await assertOwnPlan(planId);
    return readPlanMealsOf(planId);
});

async function readPlanDetail(coachId: string, planId: string): Promise<PlanDetail> {
    const db = getDb();

    // a coach can only fetch their own plans
    const planRows = await db
        .select({ ...getColumns(plan) })
        .from(plan)
        .where(and(eq(plan.id, planId), eq(plan.coachId, coachId)))
        .limit(1);

    if (!planRows.length) error(404, "Plan not found");

    const planRow = planRows[0];

    const [traineeRows, progressMap, sessions, meals, hasStarted] = await Promise.all([
        db
            .select({ id: trainee.id, name: user.name, image: user.image })
            .from(trainee)
            .innerJoin(user, eq(user.id, trainee.id))
            .where(eq(trainee.id, planRow.traineeId))
            .limit(1),
        readSessionStatsForPlanIds([planRow.id]),
        planRow.type === "workout" ? readPlanSessionsWithMovements(planRow.id) : [],
        planRow.type === "diet" ? readPlanMealsOf(planRow.id) : [],
        planRow.type === "workout" ? readPlanHasStarted(planRow.id) : false,
    ]);

    return {
        plan: planRow,
        trainee: traineeRows[0] ?? { id: planRow.traineeId, name: "—", image: null },
        progress: progressMap.get(planRow.id) ?? { totalSessions: 0, reachedSessions: 0 },
        hasStarted,
        sessions,
        meals,
    };
}

export const getPlanDetailFn = query.live(z.uuid(), async function* (planId) {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;
    let current = await readPlanDetail(coachId, planId);
    let signature = JSON.stringify(current);
    yield current;

    const subscription = subscribeToChanged(coachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readPlanDetail(coachId, planId);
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

function pendingRequestsSignature(rows: PlanRequestDetail[]) {
    return rows.map((row) => row.id).join(",");
}

export const getPendingPlanRequests = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;

    let current = await readPendingPlanRequests(coachId);
    yield current;

    const subscription = subscribeToChanged(coachId, [PLAN_REQUESTS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readPendingPlanRequests(coachId);

            if (pendingRequestsSignature(next) !== pendingRequestsSignature(current)) {
                current = next;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});
