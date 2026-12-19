<script lang="ts">
    import { Badge, Button } from "@fitness/ui";
    import { Award01Icon, CheckIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PlanSummary } from "../types.ts";

    type Props = {
        plan: PlanSummary;
        errorMessage?: string;
    };

    const { plan, errorMessage }: Props = $props();
</script>

<div class="rounded-lg bg-linear-to-br from-primary/50 to-primary p-4 flex flex-col gap-4">
    <span class="w-12 h-12 rounded-lg bg-primary-foreground flex items-center justify-center text-primary">
        <HugeiconsIcon icon={Award01Icon} size={24} strokeWidth={2} />
    </span>
    <div class="flex flex-col gap-2">
        <Badge class="self-start">
            <HugeiconsIcon icon={CheckIcon} size={16} />
            برنامه تکمیل شده
        </Badge>
        <h2 class="prose prose-2xl text-primary-foreground font-bold">{plan.title}</h2>
        <p class="prose prose-sm text-primary-foreground/80">
            {plan.weeks} هفته تمرین منظم و پیشرفت
        </p>
    </div>
</div>
<section class="flex flex-col gap-2" aria-label="جمع بندی برنامه">
    <div class="flex items-end justify-between">
        <div class="flex flex-col">
            <p class="prose prose-sm text-muted-foreground">نتایج تو</p>
            <h4 class="prose prose-lg font-medium text-foreground">جمع بندی برنامه</h4>
        </div>
        <p class="prose prose-sm text-muted-foreground">{plan.weeks} هفته</p>
    </div>
    <div class="grid grid-cols-3 gap-2">
        <div class="rounded-md border bg-secondary p-2 flex flex-col">
            <p class="prose prose-lg text-foreground">{plan.totalSessions}</p>
            <p class="prose prose-sm text-muted-foreground">جلسه</p>
        </div>
        <div class="rounded-md border bg-secondary p-2 flex flex-col">
            <p class="prose prose-lg text-foreground">{plan.totalMovements}</p>
            <p class="prose prose-sm text-muted-foreground">تمرین</p>
        </div>
        <div class="rounded-md border bg-secondary p-2 flex flex-col">
            <p class="prose prose-lg text-foreground">{plan.completionPercent}%</p>
            <p class="prose prose-sm text-muted-foreground">تکمیل</p>
        </div>
    </div>
</section>
<section class="whats-next-card rounded-lg border border-primary/25 p-4 flex flex-col gap-3" aria-label="قدم بعدی">
    <div class="flex flex-col gap-1">
        <p class="prose prose-sm text-muted-foreground">به حرکت ادامه بده</p>
        <h4 class="prose prose-lg font-bold text-foreground">برای قدم بعدی آماده‌ای؟</h4>
        <p class="prose prose-sm text-muted-foreground">می‌تونی همین برنامه رو از اول تمرین کنی یا از مربیت برنامه جدید بگیری.</p>
    </div>
    <form method="POST" action="?/replayPlan">
        <Button type="submit" size="lg" class="w-full">دوباره تمرین کن</Button>
    </form>
    <p class="prose prose-sm text-muted-foreground">با شروع دوباره، سابقه جلسات این برنامه پاک می‌شه.</p>
    {#if errorMessage}
        <p class="prose prose-sm text-destructive" role="alert">{errorMessage}</p>
    {/if}
</section>

<style>
    .whats-next-card {
        background: radial-gradient(circle at 100% 0px, rgba(199, 246, 91, 0.12), rgba(0, 0, 0, 0) 48%);
    }
</style>
