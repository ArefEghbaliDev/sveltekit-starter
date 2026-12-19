import { redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getDb, coach, trainee } from "@fitness/db";
import { COACH_APP_URL } from "$app/env/private";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals, url }) => {
    if (!locals.user) return;

    const [traineeRow] = await getDb()
        .select({ isOnboarded: trainee.is_onboarded, isSuspended: trainee.is_suspended })
        .from(trainee)
        .where(eq(trainee.id, locals.user.id))
        .limit(1);

    if (!traineeRow) {
        // A signed-in coach in the trainee app belongs in the coach app.
        const [coachRow] = await getDb().select({ id: coach.id }).from(coach).where(eq(coach.id, locals.user.id)).limit(1);

        if (coachRow) redirect(303, COACH_APP_URL, { external: true });
        return;
    }

    // The ban page is handled by the suspension guard in hooks; onboarding
    // redirects would only bounce a banned trainee back and forth.
    if (url.pathname === "/ban") return;

    // Also covers client-side navigation data requests, which hooks must not
    // redirect directly (the client can only follow redirects from load data).
    if (traineeRow.isSuspended) redirect(303, "/ban");

    const onOnboarding = url.pathname === "/onboarding";

    if (!traineeRow.isOnboarded && !onOnboarding) redirect(303, "/onboarding");
    if (traineeRow.isOnboarded && onOnboarding) redirect(303, "/");
};
