<script lang="ts">
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { IconSvgObject } from "@hugeicons/core-free-icons/types";
    import type { Snippet } from "svelte";
    import { cn } from "cn";

    type Props = {
        icon: IconSvgObject;
        title: string;
        description?: string;
        children?: Snippet;
        className?: string;
    };

    let { icon, title, description, className, children }: Props = $props();
</script>

<div
    class={cn(
        "rounded-lg bg-secondary/40 border border-dashed border-border p-6 flex flex-col items-center justify-center gap-1 text-center",
        className,
    )}
>
    <span class="rounded-full w-12 h-12 bg-background text-muted-foreground flex items-center justify-center mb-1">
        <HugeiconsIcon {icon} size={22} />
    </span>
    <p class="prose text-foreground font-medium">{title}</p>
    {#if description}
        <p class="prose prose-sm text-muted-foreground leading-5">{description}</p>
    {/if}
    {@render children?.()}
</div>
