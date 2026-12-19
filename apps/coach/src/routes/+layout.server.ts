import { redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { coach, getDb, trainee } from "@fitness/db";
import { TRAINEE_APP_URL } from "$app/env/private";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals, url }) => {
    if (!locals.user) return { subscriptionRequired: false };

    const [coachRow] = await getDb()
        .select({ isOnboarded: coach.is_onboarded })
        .from(coach)
        .where(eq(coach.id, locals.user.id))
        .limit(1);

    if (!coachRow) {
        // A signed-in trainee in the coach app belongs in the trainee app.
        // Also covers client-side navigation data requests, which hooks must
        // not redirect directly (the client only follows redirects in load data).
        const [traineeRow] = await getDb()
            .select({ id: trainee.id })
            .from(trainee)
            .where(eq(trainee.id, locals.user.id))
            .limit(1);

        if (traineeRow) redirect(303, TRAINEE_APP_URL, { external: true });
        return { subscriptionRequired: false };
    }

    const onOnboarding = url.pathname === "/onboarding";
    const subscriptionRequired = coachRow.isOnboarded && !locals.subscriptionActive;

    if (!coachRow.isOnboarded && !onOnboarding) redirect(303, "/onboarding");
    if (coachRow.isOnboarded && onOnboarding) {
        redirect(303, subscriptionRequired ? "/subscription" : "/");
    }

    const onSubscription = url.pathname === "/subscription";

    if (subscriptionRequired && !onSubscription) {
        redirect(303, "/subscription");
    }

    return { subscriptionRequired };
};
