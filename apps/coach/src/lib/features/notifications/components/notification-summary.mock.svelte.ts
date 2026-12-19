import type { PendingRequestSummary } from "../types.ts";

/**
 * Reactive stand-in for `getPendingRequestSummary`'s live query, so component
 * tests can push new summaries and let effects react to them.
 */
export const summaryState = $state<{ current: PendingRequestSummary | null }>({ current: null });

export function setSummary(summary: PendingRequestSummary) {
    summaryState.current = summary;
}
