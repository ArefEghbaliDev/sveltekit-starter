<script lang="ts">
    import { ChevronLeftIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Avatar, AvatarFallback, AvatarImage, Progress } from "@fitness/ui";
    import { progressPercent, currentSessionNumber } from "#lib/features/plan/index.ts";
    import type { TraineeListItem } from "@fitness/schema";

    type Props = { trainee: TraineeListItem };

    let { trainee }: Props = $props();

    function avatarFallback(name: string) {
        return (
            name
                .trim()
                .split(" ")
                .map((w) => w[0])
                .filter(Boolean)
                .slice(0, 2)
                .join(" ") || "ش"
        );
    }
</script>

<a
    href={`/trainees/${trainee.id}`}
    class="rounded-lg bg-card border border-border p-3 flex items-center gap-3 shadow-2xs transition-transform duration-150 active:translate-y-px active:scale-[0.99]"
>
    <Avatar class="w-12 h-12 shrink-0">
        <AvatarImage src={trainee.image ?? undefined} alt={trainee.name} />
        <AvatarFallback>{avatarFallback(trainee.name)}</AvatarFallback>
    </Avatar>
    <div class="flex flex-col min-w-0 flex-1">
        <div class="flex items-center gap-2 min-w-0">
            <p class="prose text-foreground truncate">{trainee.name}</p>
            {#if trainee.pendingRequests > 0}
                <span class="rounded-full bg-destructive/10 text-destructive text-xs px-2 py-0.5 shrink-0 select-none">
                    {trainee.pendingRequests} درخواست در انتظار
                </span>
            {/if}
        </div>
        {#if trainee.currentPlan}
            <p class="prose prose-sm text-muted-foreground truncate">
                {trainee.currentPlan.title}
                · جلسه {currentSessionNumber(trainee.currentPlan.progress) ?? trainee.currentPlan.progress.totalSessions}
                از {trainee.currentPlan.progress.totalSessions}
            </p>
            <Progress value={progressPercent(trainee.currentPlan.progress)} class="h-1.5" />
        {:else}
            <p class="prose prose-sm text-muted-foreground truncate">برنامه‌ای ندارد</p>
        {/if}
    </div>
    <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground shrink-0" />
</a>
