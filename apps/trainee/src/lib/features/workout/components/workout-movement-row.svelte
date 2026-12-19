<script lang="ts">
    import { CheckIcon, Clock01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";
    import type { WorkoutMovementStatus } from "../types.ts";
    import { formatDuration } from "../utils.ts";

    type Props = {
        id: string;
        name: string;
        position: number;
        sets: number;
        reps: number;
        status: WorkoutMovementStatus;
        durationSec: number | null;
        supersetGroup?: number | null;
    };

    let { id, name, position, sets, reps, status, durationSec, supersetGroup = null }: Props = $props();

    const statusLabel = $derived(status === "completed" ? "تکمیل شده" : status === "in_progress" ? "در حال انجام" : "شروع نشده");
</script>

<a
    href={`/workout/${id}`}
    class="p-3 flex items-center justify-between gap-3 min-h-14 hover:bg-muted/50 transition-[transform,background-color] duration-150 active:scale-[0.99] active:bg-accent"
    aria-label={`${name}، ${sets} ست و ${reps} تکرار${supersetGroup !== null ? `، سوپرست ${supersetGroup}` : ""}، ${statusLabel}`}
>
    <div class="flex items-center gap-3 min-w-0">
        <span
            class={cn(
                "w-8 h-8 rounded-full bg-accent text-foreground prose prose-sm font-medium flex items-center justify-center shrink-0 select-none",
                { "bg-primary text-primary-foreground": status === "completed" },
            )}
        >
            {position}
        </span>
        <div class="flex flex-col min-w-0">
            <p class="prose prose-sm text-foreground truncate">{name}</p>
            <p class="prose prose-sm text-muted-foreground whitespace-nowrap">
                {sets} ست × {reps} تکرار
            </p>
        </div>
    </div>
    <div class="flex flex-col items-end gap-1 shrink-0">
        {#if status === "completed"}
            <span class="inline-flex items-center gap-1 text-primary">
                <HugeiconsIcon icon={CheckIcon} size={16} />
                <span class="prose prose-sm">
                    {durationSec !== null ? formatDuration(durationSec) : "تکمیل شده"}
                </span>
            </span>
        {:else if status === "in_progress"}
            <span class="inline-flex items-center gap-1.5 text-primary">
                <span class="relative flex h-2 w-2" aria-hidden="true">
                    <span
                        class="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:animate-none"
                    ></span>
                    <span class="relative inline-flex h-2 w-2 rounded-full bg-primary"></span>
                </span>
                <span class="prose prose-sm">در حال انجام</span>
            </span>
        {:else}
            <span class="inline-flex items-center gap-1 text-muted-foreground">
                <HugeiconsIcon icon={Clock01Icon} size={20} />
                <span class="prose prose-sm text-[12px] text-muted-foreground">شروع نشده</span>
            </span>
        {/if}
    </div>
</a>
