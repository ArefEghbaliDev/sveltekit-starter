<script lang="ts">
    import { Badge } from "@fitness/ui";
    import type { ActivityStats, PlanSummary } from "../types.ts";

    type Props = {
        plan: PlanSummary;
        activity: ActivityStats;
    };

    const { plan, activity }: Props = $props();

    const remaining = $derived(plan.totalSessions - plan.completedSessions);
</script>

<div class="rounded-lg border bg-secondary p-4 flex flex-col gap-2">
    <div class="flex items-center justify-between">
        <p class="prose prose-sm text-muted-foreground">فعالیت</p>
        {#if activity.daysSinceFirstSession !== null && activity.daysSinceFirstSession > 0}
            <Badge>روز {activity.daysSinceFirstSession}</Badge>
        {/if}
    </div>
    <p class="prose text-foreground">جلسات تکمیل شده: {activity.totalCompleted}</p>
    <p class="prose prose-sm text-primary">
        {plan.completedSessions} جلسه تکمیل شده و {remaining} از این برنامه مونده
    </p>
</div>
