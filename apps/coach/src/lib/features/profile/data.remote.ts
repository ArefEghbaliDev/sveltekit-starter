import { getRequestEvent, query } from "$app/server";
import { getCoachRank, getDb } from "@fitness/db";
import { error } from "@sveltejs/kit";
import { assertActiveSubscription, getActiveSubscription } from "#lib/server/subscription-access.ts";

export const getCoachProfileFn = query(async () => {
    const event = getRequestEvent();

    assertActiveSubscription(event.locals);

    const db = getDb();
    const coachId = event.locals.user!.id;

    const [coach, activeSubscription, rank] = await Promise.all([
        db.query.coach.findFirst({
            where: {
                id: coachId,
            },
            columns: {
                code: true,
                telegramUsername: true,
                whatsappPhone: true,
            },
        }),
        getActiveSubscription(coachId),
        getCoachRank(db, coachId),
    ]);

    if (!coach) error(404, "Coach not found");

    const code = coach.code ?? null;
    const telegramUsername = coach.telegramUsername ?? null;
    const whatsappPhone = coach.whatsappPhone ?? null;
    const subscription = activeSubscription
        ? {
              id: activeSubscription.id,
              status: activeSubscription.status,
              startsAt: activeSubscription.startsAt,
              endsAt: activeSubscription.endsAt,
              plan: {
                  id: activeSubscription.planId,
                  duration: activeSubscription.planDuration,
              },
          }
        : null;

    return {
        user: {
            name: event.locals.user!.name,
            avatar: event.locals.user!.image,
            phoneNumber: event.locals.user!.phoneNumber,
        },
        code,
        telegramUsername,
        whatsappPhone,
        rank,
        subscription,
    };
});
