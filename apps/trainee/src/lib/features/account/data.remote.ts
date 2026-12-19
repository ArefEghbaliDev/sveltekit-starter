import { error } from "@sveltejs/kit";
import { getRequestEvent, query } from "$app/server";
import { eq } from "drizzle-orm";
import { getDb, subscribeToChanged, trainee, TRAINEE_STATUS_CHANGED_CHANNEL } from "@fitness/db";
import type { AccountStatus } from "./types.ts";

async function readAccountStatus(traineeId: string): Promise<AccountStatus> {
    const [row] = await getDb()
        .select({
            isSuspended: trainee.is_suspended,
            reason: trainee.suspension_reason,
        })
        .from(trainee)
        .where(eq(trainee.id, traineeId))
        .limit(1);

    return row ?? { isSuspended: false, reason: null };
}

/**
 * Emits the trainee's suspension status whenever their coach bans or unbans them.
 * The first value is the current state; later values are pushed via Postgres
 * LISTEN/NOTIFY so the UI reacts without a refresh.
 */
export const getAccountStatus = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const traineeId = locals.user.id;

    let current = await readAccountStatus(traineeId);
    yield current;

    const subscription = subscribeToChanged(traineeId, [TRAINEE_STATUS_CHANGED_CHANNEL], request.signal);

    try {
        while (!request.signal.aborted) {
            // The timeout is a fallback in case a NOTIFY was missed.
            await subscription.next(15_000);

            if (request.signal.aborted) break;

            const next = await readAccountStatus(traineeId);

            if (next.isSuspended !== current.isSuspended || next.reason !== current.reason) {
                current = next;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});
