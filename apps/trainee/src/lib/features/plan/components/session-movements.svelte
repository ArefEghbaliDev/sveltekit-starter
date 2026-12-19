<script lang="ts">
    import { getSessionMovementsFn } from "#lib/features/plan/data.remote.ts";
    import { formatDuration, groupMovementsBySuperset } from "#lib/features/workout/utils.ts";
    import { Badge, Button, MovementVideo, Skeleton } from "@fitness/ui";
    import { CheckIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";

    type Props = {
        planId: string;
        sessionId: string;
        isCurrent?: boolean;
    };

    let { planId, sessionId, isCurrent = false }: Props = $props();

    type SessionMovement = Awaited<ReturnType<typeof getSessionMovementsFn>>[number];
</script>

<svelte:boundary>
    {@const movements = await getSessionMovementsFn({ planId, sessionId })}
    {#if movements.length === 0}
        <p class="prose prose-sm text-muted-foreground text-center p-4">حرکتی برای این جلسه ثبت نشده</p>
    {:else}
        {@const blocks = groupMovementsBySuperset(movements)}
        <ul class="flex flex-col gap-2" aria-label="حرکات این جلسه">
            {#snippet movementRow(item: SessionMovement)}
                <svelte:element
                    this={isCurrent ? "a" : "div"}
                    {...isCurrent ? { href: `/workout/${item.id}` } : {}}
                    class="p-3 flex flex-col gap-3 {isCurrent ? 'hover:bg-muted/50 transition-colors' : ''}"
                    aria-label={`${item.name}، ${item.sets} ست و ${item.reps} تکرار${
                        item.supersetGroup !== null ? `، سوپرست ${item.supersetGroup}` : ""
                    }${
                        item.status === "completed"
                            ? `، تکمیل شده${item.durationSec !== null ? `، زمان ${formatDuration(item.durationSec)}` : ""}`
                            : ""
                    }`}
                >
                    {#if item.thumbnailUrl && item.videoUrl}
                        <MovementVideo label={item.name} poster={item.thumbnailUrl} src={item.videoUrl} />
                    {/if}
                    <div class="flex items-center gap-3 min-w-0">
                        <span
                            class="w-8 h-8 rounded-full bg-muted text-foreground prose prose-sm font-medium flex items-center justify-center shrink-0 select-none"
                        >
                            {item.position}
                        </span>
                        <p class="prose prose-sm text-foreground truncate">{item.name}</p>
                    </div>
                    <div class="flex flex-col items-end shrink-0">
                        {#if item.status === "completed"}
                            <span class="inline-flex items-center gap-1 text-primary">
                                <HugeiconsIcon icon={CheckIcon} size={14} />
                                <span class="prose prose-sm">
                                    {item.durationSec !== null ? formatDuration(item.durationSec) : "تکمیل شده"}
                                </span>
                            </span>
                        {:else}
                            <span class="prose prose-sm text-foreground whitespace-nowrap">
                                {item.sets} ست × {item.reps} تکرار
                            </span>
                        {/if}
                    </div>
                </svelte:element>
            {/snippet}
            {#each blocks as block (block.kind === "single" ? block.movement.id : `group-${block.group}`)}
                {#if block.kind === "single"}
                    <li class="rounded-lg bg-card border border-border overflow-clip">
                        {@render movementRow(block.movement)}
                    </li>
                {:else}
                    <li class="rounded-lg bg-secondary/40 border border-accent overflow-clip">
                        <div class="flex items-center gap-2 px-3 pt-3">
                            <Badge variant="primary">سوپرست {block.group}</Badge>
                            <p class="prose prose-xs text-muted-foreground">این حرکت‌ها را پشت سر هم انجام بده</p>
                        </div>
                        <ul class="divide-y divide-border">
                            {#each block.movements as item (item.id)}
                                <li>{@render movementRow(item)}</li>
                            {/each}
                        </ul>
                    </li>
                {/if}
            {/each}
        </ul>
    {/if}
    {#snippet pending()}
        <div class="flex flex-col gap-2">
            {#each [0, 1, 2] as row (row)}
                <Skeleton class="w-full h-14 rounded-lg" />
            {/each}
        </div>
    {/snippet}
    {#snippet failed(_, reset)}
        <div class="rounded-lg bg-card border border-border p-4 flex flex-col gap-2">
            <p class="prose prose-sm text-muted-foreground">دریافت حرکات ناموفق بود</p>
            <Button type="button" variant="outline" size="sm" onclick={reset}>تلاش دوباره</Button>
        </div>
    {/snippet}
</svelte:boundary>
