import { error } from "@sveltejs/kit";
import { and, eq, gt } from "drizzle-orm";
import { coachSubscription, getDb, subscriptionPlan } from "@fitness/db";

export async function getActiveSubscription(coachId: string, now = new Date()) {
    const [row] = await getDb()
        .select({
            id: coachSubscription.id,
            status: coachSubscription.status,
            startsAt: coachSubscription.startsAt,
            endsAt: coachSubscription.endsAt,
            planId: subscriptionPlan.id,
            planDuration: subscriptionPlan.duration,
        })
        .from(coachSubscription)
        .innerJoin(subscriptionPlan, eq(subscriptionPlan.id, coachSubscription.planId))
        .where(
            and(
                eq(coachSubscription.coachId, coachId),
                eq(coachSubscription.status, "active"),
                gt(coachSubscription.endsAt, now),
            ),
        )
        .limit(1);

    return row ?? null;
}

export async function hasActiveSubscription(coachId: string, now = new Date()): Promise<boolean> {
    return (await getActiveSubscription(coachId, now)) !== null;
}

export function assertActiveSubscription(locals: App.Locals) {
    if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");
    if (!locals.subscriptionActive) error(403, "اشتراک شما منقضی شده است");
}
