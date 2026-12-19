<script lang="ts">
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import PendingRequestCard from "./pending-request-card.svelte";
    import { acceptTraineeRequest, rejectTraineeRequest, getPendingTraineeRequests } from "../data.remote.ts";
    import { UsersRoundIcon } from "@hugeicons/core-free-icons";
    import { Badge } from "@fitness/ui";
    import type { PendingTraineeRequest } from "../types.ts";

    type Props = {
        showEmptyState?: boolean;
    };

    let { showEmptyState = true }: Props = $props();

    const pendingRequestsP = getPendingTraineeRequests();
    const requests = $derived(pendingRequestsP.current ?? []);

    async function accept(request: PendingTraineeRequest) {
        try {
            await acceptTraineeRequest({ traineeId: request.traineeId });
            pendingRequestsP.reconnect();
        } catch (err) {
            console.error("accept failed", err);
        }
    }

    async function reject(request: PendingTraineeRequest) {
        try {
            await rejectTraineeRequest({ traineeId: request.traineeId });
            pendingRequestsP.reconnect();
        } catch (err) {
            console.error("reject failed", err);
        }
    }
</script>

{#if requests.length > 0}
    <section aria-label="درخواست‌های اتصال ورزشکار">
        <div class="flex items-center justify-between mb-3">
            <h2 class="prose prose-lg text-foreground font-medium">درخواست‌های اتصال ورزشکار</h2>
            <Badge>{requests.length}</Badge>
        </div>
        <div class="flex flex-col gap-2">
            {#each requests as request (request.id)}
                <PendingRequestCard {request} onAccept={() => accept(request)} onReject={() => reject(request)} />
            {/each}
        </div>
    </section>
{:else if showEmptyState}
    <EmptyState
        icon={UsersRoundIcon}
        title="درخواستی در انتظار نیست"
        description="درخواست‌های اتصال ورزشکار جدید اینجا ظاهر می‌شوند"
    />
{/if}
