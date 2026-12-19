<script lang="ts">
    import { Button, Skeleton } from "@fitness/ui";
    import { fly } from "svelte/transition";
    import { getPlansRequestsFn } from "../data.remote";
    import { RequestCard } from "#lib/features/trainee/index.ts";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import { CheckmarkBadge01Icon, ChevronLeftIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import PlanRequestDrawer from "#lib/features/plan/components/composer/plan-request-drawer.svelte";
    import { getPlanRequestFn } from "#lib/features/plan/data.remote.ts";
    import type { PlanRequest, PlanRequestDetail } from "@fitness/schema";

    const dataPromise = getPlansRequestsFn();

    let drawerOpen = $state(false);
    let selectedRequest = $state<PlanRequestDetail | null>(null);
    let loadingDetail = $state(false);

    async function openRequestDetail(request: PlanRequest) {
        loadingDetail = true;
        try {
            const detail = await getPlanRequestFn(request.id);
            if (detail) {
                selectedRequest = detail;
                drawerOpen = true;
            }
        } catch (error) {
            console.error("Failed to load request detail:", error);
        } finally {
            loadingDetail = false;
        }
    }

    function closeDrawer() {
        drawerOpen = false;
        selectedRequest = null;
    }
</script>

{#if dataPromise.error}
    <div></div>
{:else if dataPromise.loading}
    <div class="flex flex-col gap-2 p-4">
        <h4 class="prose font-medium text-foreground">درخواست‌های در انتظار</h4>
        <Skeleton class="w-full h-20" />
        <Skeleton class="w-full h-20" />
        <Skeleton class="w-full h-20" />
    </div>
{:else}
    <div class="flex flex-col gap-2 p-4">
        {#if dataPromise.current!.plansCount > 0}
            <div class="flex items-center justify-between">
                <h4 class="prose font-medium text-foreground">
                    درخواست‌های در انتظار
                    <span class="text-primary prose prose-sm">({dataPromise.current?.plansCount})</span>
                </h4>
                <Button type="button" href="/plan-requests" variant="link" size="xs">
                    مشاهده همه
                    <HugeiconsIcon icon={ChevronLeftIcon} size={18} />
                </Button>
            </div>
            {#each dataPromise.current?.plans as request, i (request.id)}
                <div in:fly={{ y: 12, duration: 250, delay: Math.min(i * 40, 240) }}>
                    <RequestCard {request} onclick={() => openRequestDetail(request)} />
                </div>
            {/each}
        {:else}
            <EmptyState
                icon={CheckmarkBadge01Icon}
                title="درخواستی در انتظار نیست"
                description="همه درخواست‌های ورزشکاران بررسی شده‌اند"
            />
        {/if}
    </div>
{/if}

<PlanRequestDrawer bind:open={drawerOpen} request={selectedRequest} />
