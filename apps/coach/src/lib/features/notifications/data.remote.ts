import { getRequestEvent, query } from "$app/server";
import { COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL, PLAN_REQUESTS_CHANGED_CHANNEL, subscribeToChanged } from "@fitness/db";
import { error } from "@sveltejs/kit";
import { readPendingRequestSummary } from "#lib/server/request-summary.ts";
import { assertActiveSubscription } from "#lib/server/subscription-access.ts";
import type { PendingRequestSummary } from "./types.ts";

function summarySignature(summary: PendingRequestSummary) {
    return [summary.planCount, summary.connectionCount, summary.latestPlan?.id ?? "", summary.latestConnection?.id ?? ""].join(
        ":",
    );
}

export const getPendingRequestSummary = query.live(async function* () {
    const { locals, request } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const coachId = locals.user.id;

    let current = await readPendingRequestSummary(coachId);
    yield current;

    const subscription = subscribeToChanged(
        coachId,
        [PLAN_REQUESTS_CHANGED_CHANNEL, COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL],
        request.signal,
    );

    try {
        while (!request.signal.aborted) {
            await subscription.next();

            if (request.signal.aborted) break;

            const next = await readPendingRequestSummary(coachId);

            if (summarySignature(next) !== summarySignature(current)) {
                current = next;
                yield next;
            }
        }
    } finally {
        subscription.close();
    }
});
