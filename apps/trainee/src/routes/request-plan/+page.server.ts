import { error } from "@sveltejs/kit";
import { getRequestEvent } from "$app/server";
import { eq } from "drizzle-orm";
import { getDb, trainee } from "@fitness/db";
import { getActivePlanTypes } from "#lib/server/plan.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [traineeRow] = await db
        .select({ coachId: trainee.coachId, city: trainee.city })
        .from(trainee)
        .where(eq(trainee.id, locals.user.id))
        .limit(1);

    if (!traineeRow) error(404, "Trainee not found");

    return {
        hasCoach: !!traineeRow.coachId,
        city: traineeRow.city,
        activePlanTypes: await getActivePlanTypes(db, locals.user.id),
    };
};
