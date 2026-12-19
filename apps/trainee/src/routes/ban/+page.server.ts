import { redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { disconnectTraineeFromCoach, getDb, trainee } from "@fitness/db";
import type { Actions, PageServerLoad } from "../$types";

export const load: PageServerLoad = async ({ locals }) => {
    if (!locals.user) redirect(303, "/");

    const [row] = await getDb()
        .select({
            isSuspended: trainee.is_suspended,
            reason: trainee.suspension_reason,
            coachId: trainee.coachId,
        })
        .from(trainee)
        .where(eq(trainee.id, locals.user.id))
        .limit(1);

    // This page only exists for suspended trainees.
    if (!row?.isSuspended) redirect(303, "/");

    return { reason: row.reason, hasCoach: !!row.coachId };
};

// A form action (not a remote function, which the suspension guard blocks)
// so a suspended trainee can leave their coach from this page. Disconnecting
// clears the suspension, so the redirect home passes the layout guard.
export const actions: Actions = {
    disconnect: async ({ locals }) => {
        if (!locals.user) redirect(303, "/");

        const [row] = await getDb()
            .select({ coachId: trainee.coachId })
            .from(trainee)
            .where(eq(trainee.id, locals.user.id))
            .limit(1);

        if (row?.coachId) {
            await disconnectTraineeFromCoach(getDb(), {
                traineeId: locals.user.id,
                coachId: row.coachId,
                endedReason: "trainee_left",
            });
        }

        redirect(303, "/");
    },
};
