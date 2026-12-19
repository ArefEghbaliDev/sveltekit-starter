import { command, getRequestEvent, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { and, eq, inArray } from "drizzle-orm";
import { coach, coachSubscription, getDb, subscriptionPlan } from "@fitness/db";
import { getActiveSubscription } from "#lib/server/subscription-access.ts";
import { changeSubscriptionSchema, coachOnboardingSchema, planDurationDays, planDurationOrder } from "./types.ts";

export const getSubscriptionPlans = query(async () => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

    const db = getDb();
    const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, locals.user.id)).limit(1);

    if (!coachRow) error(403, "این حساب مربی نیست");

    const [usedTrial] = await db
        .select({ id: coachSubscription.id })
        .from(coachSubscription)
        .innerJoin(subscriptionPlan, eq(subscriptionPlan.id, coachSubscription.planId))
        .where(and(eq(coachSubscription.coachId, locals.user.id), eq(subscriptionPlan.duration, "trial")))
        .limit(1);

    const rows = await db
        .select({
            id: subscriptionPlan.id,
            duration: subscriptionPlan.duration,
            price: subscriptionPlan.price,
        })
        .from(subscriptionPlan)
        .where(eq(subscriptionPlan.isActive, true));

    return rows
        .filter((plan) => !usedTrial || plan.duration !== "trial")
        .sort((a, b) => planDurationOrder.indexOf(a.duration) - planDurationOrder.indexOf(b.duration));
});

export const getCurrentSubscriptionPlanId = query(async () => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

    const subscription = await getActiveSubscription(locals.user.id);
    return subscription?.planId ?? null;
});

export const completeOnboarding = command(
    coachOnboardingSchema,
    async ({ description, subscriptionId, telegramUsername, whatsappPhone }) => {
        const { locals } = getRequestEvent();

        if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

        const db = getDb();

        const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, locals.user.id)).limit(1);

        if (!coachRow) error(403, "این حساب مربی نیست");

        const [planRow] = await db
            .select({ id: subscriptionPlan.id, duration: subscriptionPlan.duration })
            .from(subscriptionPlan)
            .where(and(eq(subscriptionPlan.id, subscriptionId), eq(subscriptionPlan.isActive, true)))
            .limit(1);

        if (!planRow) error(400, "پلن انتخابی معتبر نیست");

        // trial starts right away; paid plans stay pending until payment is confirmed
        const isTrial = planRow.duration === "trial";
        const now = new Date();
        const endsAt = new Date(now.getTime() + planDurationDays[planRow.duration] * 24 * 60 * 60 * 1000);

        await db.transaction(async (tx) => {
            const updated = await tx
                .update(coach)
                .set({
                    description,
                    telegramUsername: telegramUsername ?? null,
                    whatsappPhone: whatsappPhone ?? null,
                    is_onboarded: true,
                })
                .where(and(eq(coach.id, locals.user!.id), eq(coach.is_onboarded, false)))
                .returning({ id: coach.id });

            if (!updated.length) error(409, "ثبت‌نام شما قبلاً تکمیل شده است");

            await tx.insert(coachSubscription).values({
                coachId: locals.user!.id,
                planId: subscriptionId,
                status: isTrial ? "active" : "pending",
                startsAt: isTrial ? now : null,
                endsAt: isTrial ? endsAt : null,
            });
        });
    },
);

export const changeSubscription = command(changeSubscriptionSchema, async ({ subscriptionId }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

    const db = getDb();
    const coachId = locals.user.id;

    const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, coachId)).limit(1);

    if (!coachRow) error(403, "این حساب مربی نیست");

    const [planRow] = await db
        .select({ id: subscriptionPlan.id, duration: subscriptionPlan.duration })
        .from(subscriptionPlan)
        .where(and(eq(subscriptionPlan.id, subscriptionId), eq(subscriptionPlan.isActive, true)))
        .limit(1);

    if (!planRow) error(400, "پلن انتخابی معتبر نیست");

    const isTrial = planRow.duration === "trial";

    if (isTrial) {
        const [usedTrial] = await db
            .select({ id: coachSubscription.id })
            .from(coachSubscription)
            .innerJoin(subscriptionPlan, eq(subscriptionPlan.id, coachSubscription.planId))
            .where(and(eq(coachSubscription.coachId, coachId), eq(subscriptionPlan.duration, "trial")))
            .limit(1);

        if (usedTrial) error(400, "دوره رایگان قبلاً استفاده شده است");
    }

    // trial starts right away; paid plans stay pending until payment is confirmed
    const now = new Date();
    const endsAt = new Date(now.getTime() + planDurationDays[planRow.duration] * 24 * 60 * 60 * 1000);
    const values = {
        planId: subscriptionId,
        status: (isTrial ? "active" : "pending") as "active" | "pending",
        startsAt: isTrial ? now : null,
        endsAt: isTrial ? endsAt : null,
    };

    await db.transaction(async (tx) => {
        // Keep previous rows so trial use stays recorded, and revoke any current access first.
        await tx
            .update(coachSubscription)
            .set({ status: "cancelled" })
            .where(and(eq(coachSubscription.coachId, coachId), inArray(coachSubscription.status, ["active", "pending"])));

        await tx.insert(coachSubscription).values({ coachId, ...values });
    });
});
