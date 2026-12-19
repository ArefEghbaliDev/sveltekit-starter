import { getRequestEvent, query } from "$app/server";
import {
    COACH_PLAN_PROGRESS_CHANGED_CHANNEL,
    getDb,
    plan,
    planSession,
    planSessionHistory,
    PLAN_REQUESTS_CHANGED_CHANNEL,
    subscribeToChanged,
    trainee,
    user,
} from "@fitness/db";
import { error } from "@sveltejs/kit";
import { and, asc, count, desc, eq, getColumns, inArray, isNull, sql } from "drizzle-orm";
import { countPendingPlanRequests, readPendingPlanRequests } from "#lib/server/plan-requests.ts";
import { assertActiveSubscription } from "#lib/server/subscription-access.ts";
import { hasPerfectAdherence } from "./utils";
import type { OverviewStats } from "./types";

async function readOverviewStats(coachId: string): Promise<OverviewStats> {
    const db = getDb();

    const now = new Date();

    const [traineeStats, planStats, currentPlans] = await Promise.all([
        db
            .select({
                total: count(),
                current: count(sql`case when ${trainee.createdAt} >= now() - interval '30 days' then 1 end`),
                previous: count(
                    sql`case when ${trainee.createdAt} >= now() - interval '60 days' and ${trainee.createdAt} < now() - interval '30 days' then 1 end`,
                ),
            })
            .from(trainee)
            .where(eq(trainee.coachId, coachId)),
        db
            .select({
                total: count(),
                current: count(sql`case when ${plan.createdAt} >= now() - interval '30 days' then 1 end`),
                previous: count(
                    sql`case when ${plan.createdAt} >= now() - interval '60 days' and ${plan.createdAt} < now() - interval '30 days' then 1 end`,
                ),
            })
            .from(plan)
            .where(eq(plan.coachId, coachId)),
        // newest active workout plan per trainee, matching the trainee app's active plan
        db
            .selectDistinctOn([plan.traineeId], {
                id: plan.id,
                createdAt: plan.createdAt,
                duration: plan.duration,
            })
            .from(plan)
            .where(and(eq(plan.coachId, coachId), eq(plan.type, "workout"), isNull(plan.completedAt)))
            .orderBy(plan.traineeId, desc(plan.createdAt)),
    ]);

    const planIds = currentPlans.map((currentPlan) => currentPlan.id);

    let sessionRows: { planId: string; id: string; position: number }[] = [];
    let historyRows: { planId: string; sessionId: string; completedAt: Date }[] = [];

    if (planIds.length) {
        [sessionRows, historyRows] = await Promise.all([
            db
                .select({
                    planId: planSession.planId,
                    id: planSession.id,
                    position: planSession.position,
                })
                .from(planSession)
                .where(inArray(planSession.planId, planIds)),
            db
                .select({
                    planId: planSessionHistory.planId,
                    sessionId: planSessionHistory.sessionId,
                    completedAt: planSessionHistory.completedAt,
                })
                .from(planSessionHistory)
                .where(and(inArray(planSessionHistory.planId, planIds), eq(planSessionHistory.archived, false)))
                .orderBy(asc(planSessionHistory.completedAt), asc(planSessionHistory.createdAt)),
        ]);
    }

    const sessionsByPlan = new Map<string, { id: string; position: number }[]>();
    for (const session of sessionRows) {
        const list = sessionsByPlan.get(session.planId) ?? [];
        list.push({ id: session.id, position: session.position });
        sessionsByPlan.set(session.planId, list);
    }

    const historyByPlan = new Map<string, { sessionId: string; completedAt: Date }[]>();
    for (const entry of historyRows) {
        const list = historyByPlan.get(entry.planId) ?? [];
        list.push({ sessionId: entry.sessionId, completedAt: entry.completedAt });
        historyByPlan.set(entry.planId, list);
    }

    const followed = currentPlans.filter((currentPlan) =>
        hasPerfectAdherence({
            planCreatedAt: currentPlan.createdAt,
            duration: currentPlan.duration,
            sessions: sessionsByPlan.get(currentPlan.id) ?? [],
            history: historyByPlan.get(currentPlan.id) ?? [],
            now,
        }),
    ).length;

    const total = currentPlans.length;

    return {
        traineeCount: traineeStats[0].total,
        plansCount: planStats[0].total,
        traineeTrend: traineeStats[0].current - traineeStats[0].previous,
        planTrend: planStats[0].current - planStats[0].previous,
        adherence: {
            followed,
            total,
            percent: total ? Math.round((followed / total) * 100) : 0,
        },
    };
}

export const getOverviewStats = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;
    let current = await readOverviewStats(coachId);
    let signature = JSON.stringify(current);
    yield current;

    const subscription = subscribeToChanged(coachId, [COACH_PLAN_PROGRESS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readOverviewStats(coachId);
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

export const getRecentPlansFn = query(async () => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [plansCount, recentPlans] = await Promise.all([
        db.select({ count: count() }).from(plan).where(eq(plan.coachId, locals.user.id)),
        db
            .select({
                ...getColumns(plan),
                traineeName: user.name,
            })
            .from(plan)
            .innerJoin(user, eq(user.id, plan.traineeId))
            .where(eq(plan.coachId, locals.user.id))
            .orderBy(desc(plan.createdAt))
            .limit(10),
    ]);

    return {
        plans: recentPlans,
        plansCount: plansCount[0].count,
    };
});

async function readPendingPlansRequests(coachId: string) {
    const [plansCount, plans] = await Promise.all([countPendingPlanRequests(coachId), readPendingPlanRequests(coachId, 10)]);

    return { plans, plansCount };
}

function pendingPlansSignature(data: Awaited<ReturnType<typeof readPendingPlansRequests>>) {
    return `${data.plansCount}:${data.plans.map((plan) => plan.id).join(",")}`;
}

export const getPlansRequestsFn = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;

    let current = await readPendingPlansRequests(coachId);
    yield current;

    const subscription = subscribeToChanged(coachId, [PLAN_REQUESTS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readPendingPlansRequests(coachId);

            if (pendingPlansSignature(next) !== pendingPlansSignature(current)) {
                current = next;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});
