<script lang="ts">
    import { ChevronDownIcon, ChevronUpIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PlanSessionDetail } from "@fitness/schema";
    import { cn } from "cn";

    type Props = { session: PlanSessionDetail };

    let { session }: Props = $props();

    let open = $state(false);

    const statusLabels: Record<string, string> = {
        not_started: "شروع نشده",
        in_progress: "در حال تمرین",
        completed: "تمام شده",
    };
</script>

<div class="rounded-lg bg-card border border-border overflow-clip shadow-2xs">
    <button
        type="button"
        class="w-full flex items-center justify-start gap-3 p-3 text-start transition-colors active:bg-muted/50"
        onclick={() => (open = !open)}
        aria-expanded={open}
        aria-label={`جلسه ${session.name}`}
    >
        <span
            class="rounded-lg w-11 h-11 bg-accent text-primary flex items-center justify-center prose prose-sm font-medium shrink-0 select-none"
        >
            {session.position}
        </span>
        <div class="flex flex-col items-start min-w-0 flex-1">
            <p class="prose prose-sm text-foreground truncate">{session.name}</p>
            {#if session.notes}
                <p class="prose prose-xs text-muted-foreground truncate select-none">
                    {session.notes}
                </p>
            {:else}
                <p class="prose prose-sm text-muted-foreground select-none">
                    {session.movements.length} حرکت
                </p>
            {/if}
        </div>
        <HugeiconsIcon icon={open ? ChevronUpIcon : ChevronDownIcon} size={18} class="text-muted-foreground shrink-0" />
    </button>
    {#if open}
        <ul class="border-t border-border flex flex-col divide-y divide-border">
            {#each session.movements as item, i (item.id)}
                <li class="flex items-center justify-between gap-2 px-3 py-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="prose prose-sm text-muted-foreground shrink-0 select-none">
                            {i + 1}.
                        </span>
                        <p class="prose prose-sm text-foreground truncate">{item.name}</p>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <span class="prose prose-sm text-foreground whitespace-nowrap select-none">
                            {item.sets} ست · {item.reps} تکرار
                        </span>
                        <span
                            class={cn(
                                "rounded-full text-xs px-2 py-0.5 select-none",
                                item.status === "completed" && "bg-primary/10 text-primary",
                                item.status === "in_progress" && "bg-secondary text-secondary-foreground",
                                item.status === "not_started" && "bg-muted text-muted-foreground",
                            )}
                        >
                            {statusLabels[item.status] ?? item.status}
                        </span>
                    </div>
                </li>
            {/each}
        </ul>
    {/if}
</div>
