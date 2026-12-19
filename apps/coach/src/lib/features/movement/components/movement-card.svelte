<script lang="ts">
    import { ChevronLeftIcon, Dumbbell01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { Movement } from "@fitness/schema";
    import { Badge } from "@fitness/ui";

    type Props = { item: Movement };

    let { item }: Props = $props();

    let failedThumbId = $state<string | null>(null);

    const categoryNames = $derived(item.categories.map((category) => category.name).join(" ، "));

    const thumbnailSrc = $derived(item.thumbnail ? `/api/videos/thumbnails/${item.id}` : null);

    // A video still being processed has a thumbnail key but no object yet.
    const thumbFailed = $derived(failedThumbId === item.id);
</script>

<a
    href={`/movements/${item.id}`}
    class="rounded-lg bg-card border border-border flex items-center gap-3 p-3 shadow-2xs transition-transform duration-150 active:translate-y-px active:scale-[0.99]"
>
    {#if thumbnailSrc && !thumbFailed}
        <img
            src={thumbnailSrc}
            width="56"
            height="56"
            class="rounded-lg aspect-square object-cover w-14 h-14"
            alt={item.name}
            onerror={() => (failedThumbId = item.id)}
        />
    {:else}
        <span class="rounded-lg w-14 h-14 bg-accent flex items-center justify-center text-primary shrink-0">
            <HugeiconsIcon icon={Dumbbell01Icon} size={22} />
        </span>
    {/if}
    <div class="flex flex-col min-w-0 gap-1">
        <p class="prose text-foreground font-medium truncate">{item.name}</p>
        <p class="prose prose-sm text-muted-foreground truncate">{categoryNames}</p>
        <Badge variant="outline">
            {item.publicMovementId ? "کپی شده" : "ساخته شده"}
        </Badge>
    </div>
    <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground mr-auto" />
</a>
