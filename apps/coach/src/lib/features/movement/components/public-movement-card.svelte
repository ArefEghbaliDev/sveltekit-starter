<script lang="ts">
    import { Dumbbell01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PublicMovement } from "@fitness/schema";

    type Props = { item: PublicMovement };

    let { item }: Props = $props();

    const durationText = $derived(
        item.durationSec != null ? `${Math.floor(item.durationSec / 60)}:${String(item.durationSec % 60).padStart(2, "0")}` : "",
    );
</script>

<div class="rounded-lg bg-card border border-border flex items-center gap-3 p-3 shadow-2xs">
    {#if item.thumbnailUrl}
        <img
            src={item.thumbnailUrl}
            width="56"
            height="56"
            class="rounded-lg aspect-square object-cover w-14 h-14"
            alt={item.name}
        />
    {:else}
        <span class="rounded-lg w-14 h-14 bg-accent flex items-center justify-center text-primary shrink-0">
            <HugeiconsIcon icon={Dumbbell01Icon} size={22} />
        </span>
    {/if}
    <div class="flex flex-col min-w-0 gap-1">
        <p class="prose text-foreground font-medium truncate">{item.name}</p>
        <p class="prose prose-sm text-muted-foreground truncate">{item.category.name}</p>
        {#if durationText}
            <span class="inline-block rounded-full bg-secondary text-secondary-foreground px-2 py-0.5 prose prose-xs">
                {durationText}
            </span>
        {/if}
    </div>
</div>
