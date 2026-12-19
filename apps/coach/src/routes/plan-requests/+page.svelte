<script lang="ts">
    import { CheckmarkBadge01Icon, ChevronLeftIcon, Dumbbell01Icon, Restaurant01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Skeleton } from "@fitness/ui";
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import Header from "#lib/components/shared/header.svelte";
    import PlanRequestDrawer from "#lib/features/plan/components/composer/plan-request-drawer.svelte";
    import { getPendingPlanRequests, getPlanRequestFn } from "#lib/features/plan/data.remote.ts";
    import { PendingRequests } from "#lib/features/trainee/index.ts";
    import type { PlanRequestDetail } from "@fitness/schema";

    const requestsQuery = getPendingPlanRequests();
    const requests = $derived(requestsQuery.current ?? []);

    let drawerOpen = $state(false);
    let selectedRequest = $state<PlanRequestDetail | null>(null);
    let loadingDetail = $state(false);

    async function openRequestDetail(request: PlanRequestDetail) {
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
</script>

<svelte:head>
    <title>درخواست‌ها | GymLab</title>
</svelte:head>

<main class="pb-28">
    <Header />
    {#if requestsQuery.error}
        <div></div>
    {:else if requestsQuery.loading}
        <div class="p-4 flex flex-col gap-2">
            <Skeleton class="w-full h-8" />
            <Skeleton class="w-full h-20" />
            <Skeleton class="w-full h-20" />
            <Skeleton class="w-full h-20" />
        </div>
    {:else}
        <div class="p-4 flex flex-col gap-4">
            <div class="flex items-center justify-between">
                <h2 class="prose prose-2xl text-foreground font-bold">درخواست‌های در انتظار</h2>
                {#if requests.length > 0}
                    <span class="prose prose-sm text-primary">({requests.length})</span>
                {/if}
            </div>
            <PendingRequests showEmptyState={false} />
            {#if requests.length > 0}
                <div class="flex flex-col gap-2">
                    {#each requests as request (request.id)}
                        <button
                            type="button"
                            class="rounded-lg bg-card border border-border flex items-center justify-start gap-2 px-4 py-3 shadow-2xs active:translate-y-px w-full text-right"
                            onclick={() => openRequestDetail(request)}
                        >
                            <div class="flex flex-col flex-1">
                                <div class="flex items-center justify-start gap-2">
                                    <p class="prose text-foreground">{request.traineeName}</p>
                                    <span class="rounded-full bg-primary/10 text-primary text-xs px-2 py-0.5"> جدید</span>
                                </div>
                                <p class="prose prose-sm text-muted-foreground flex items-center justify-start gap-1">
                                    <HugeiconsIcon
                                        icon={request.type === "workout" ? Dumbbell01Icon : Restaurant01Icon}
                                        size={14}
                                    />
                                    {request.type === "workout" ? "برنامه تمرینی" : "برنامه غذایی"}
                                </p>
                            </div>
                            <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-muted-foreground" />
                        </button>
                    {/each}
                </div>
            {:else}
                <EmptyState
                    icon={CheckmarkBadge01Icon}
                    title="درخواست برنامه‌ای در انتظار نیست"
                    description="همه درخواست‌های برنامه بررسی شده‌اند"
                />
            {/if}
        </div>
    {/if}
</main>
<BottomNavbar />

<PlanRequestDrawer bind:open={drawerOpen} request={selectedRequest} />
