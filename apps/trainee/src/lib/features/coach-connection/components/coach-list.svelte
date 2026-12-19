<script lang="ts">
    import { cn } from "cn";
    import { Badge, Button } from "@fitness/ui";
    import { User02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { coachRankLabel } from "#lib/coach-rank.ts";
    import { getMyCoachRequest, getCoachesByCity, submitCoachRequest } from "#lib/features/coach-connection/data.remote.ts";
    import type { CoachCard, MyCoachRequest } from "#lib/features/coach-connection/types.ts";

    type Props = {
        city: string;
        onSuccess?: () => void;
    };
    let { city, onSuccess }: Props = $props();

    let submitting = $state<Set<string>>(new Set());

    const myRequestP = getMyCoachRequest();
    const myRequest = $derived(myRequestP.current ?? null);

    const coachesP = getCoachesByCity({ city });
    const coaches = $derived(coachesP.current ?? []) as CoachCard[];
    const coachesError = $derived(coachesP.error);

    function isConnectedTo(coachId: string) {
        return myRequest?.status === "accepted" && myRequest.coachId === coachId;
    }

    async function sendRequest(coachId: string) {
        submitting = new Set([...submitting, coachId]);
        try {
            await submitCoachRequest({ coachId });
            await myRequestP.refresh();
            await coachesP.refresh();
            await onSuccess?.();
        } catch {
            // Error surface is handled elsewhere; reset submitting state.
        } finally {
            submitting = new Set([...submitting].filter((id) => id !== coachId));
        }
    }
</script>

{#if coachesError}
    <p class="prose prose-sm text-destructive text-center py-4">بارگذاری مربیان ناموفق بود.</p>
{:else if coaches.length === 0}
    <div
        class="rounded-lg bg-secondary/40 border border-dashed border-border p-6 flex flex-col items-center justify-center gap-1 text-center"
    >
        <span
            class="w-12 h-12 rounded-full bg-background text-muted-foreground flex items-center justify-center"
            aria-hidden="true"
        >
            <HugeiconsIcon icon={User02Icon} size={22} />
        </span>
        <p class="prose text-foreground font-medium">مربی در این شهر یافت نشد.</p>
    </div>
{:else}
    <div class="flex flex-col gap-2">
        {#each coaches as coach (coach.id)}
            {@const rankLabel = coachRankLabel(coach.rank)}
            <div
                class="rounded-lg bg-card border border-border p-3 flex items-center justify-between gap-3 shadow-2xs"
                aria-label={coach.name}
            >
                <div class="flex items-center gap-3 flex-1 min-w-0">
                    <div class="w-10 h-10 rounded-full bg-secondary shrink-0 flex items-center justify-center">
                        <HugeiconsIcon icon={User02Icon} size={16} />
                    </div>
                    <div class="flex flex-col min-w-0 flex-1">
                        <div class="flex items-center gap-2 min-w-0">
                            <p class="prose prose-sm text-foreground font-medium truncate">
                                {coach.name}
                            </p>
                            {#if rankLabel}
                                <Badge variant="primary" class="shrink-0">{rankLabel}</Badge>
                            {/if}
                        </div>
                        <p class="prose prose-xs text-muted-foreground truncate">
                            {coach.province} · {coach.city}
                        </p>
                    </div>
                </div>
                <Button
                    type="button"
                    size="sm"
                    disabled={isConnectedTo(coach.id) || submitting.has(coach.id)}
                    onclick={() => sendRequest(coach.id)}
                >
                    {#if isConnectedTo(coach.id)}
                        وصل شده
                    {:else if submitting.has(coach.id)}
                        در انتظار…
                    {:else}
                        درخواست اتصال
                    {/if}
                </Button>
            </div>
        {/each}
    </div>
{/if}
