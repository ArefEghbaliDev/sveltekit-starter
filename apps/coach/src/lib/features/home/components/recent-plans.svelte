<script lang="ts">
    import { Button, Skeleton } from "@fitness/ui";
    import { getRecentPlansFn } from "../data.remote";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import { Calendar04Icon, ChevronLeftIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { PlanCard } from "#lib/features/plan/index.ts";
    import { fly } from "svelte/transition";

    const dataPromise = getRecentPlansFn();
</script>

{#if dataPromise.error}
    <div></div>
{:else if dataPromise.loading}
    <div class="flex flex-col gap-2 p-4">
        <h4 class="prose font-medium text-foreground">برنامه های اخیر</h4>
        <Skeleton class="w-full h-20" />
        <Skeleton class="w-full h-20" />
        <Skeleton class="w-full h-20" />
    </div>
{:else}
    <div class="flex flex-col gap-2 p-4">
        <div class="flex items-center justify-between">
            <p class="prose prose-lg font-medium text-foreground">برنامه‌های اخیر</p>
            <Button type="button" variant="link" size="xs" href="/plans">
                همه برنامه‌ها
                <HugeiconsIcon icon={ChevronLeftIcon} size={18} />
            </Button>
        </div>
        {#if dataPromise.current!.plansCount > 0}
            {#each dataPromise.current?.plans as plan, i (plan.id)}
                <div in:fly={{ y: 12, duration: 250, delay: Math.min(i * 40, 240) }}>
                    <PlanCard {plan} />
                </div>
            {/each}
        {:else}
            <EmptyState icon={Calendar04Icon} title="هنوز برنامه‌ای نداری" description="برنامه‌ای بساز و به ورزشکارت اختصاص بده">
                <Button type="button" class="mt-2" href="/plans/create">ساخت برنامه</Button>
            </EmptyState>
        {/if}
    </div>
{/if}
