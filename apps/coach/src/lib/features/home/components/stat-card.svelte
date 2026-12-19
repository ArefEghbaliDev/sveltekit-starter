<script lang="ts">
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { IconSvgObject } from "@hugeicons/core-free-icons/types";
    import { Separator } from "@fitness/ui";

    type Props = {
        icon: IconSvgObject;
        label: string;
        value: string | number;
        trend?: number;
        iconClass?: string;
    };

    let { icon, label, value, trend }: Props = $props();

    const trendLabel = $derived(
        trend === undefined ? null : trend === 0 ? "بدون تغیر" : `${trend > 0 ? "+" : "−"}${Math.abs(trend)} در ۳۰ روز اخیر`,
    );

    const trendClass = $derived(
        trend === undefined || trend === 0 ? "text-muted-foreground" : trend > 0 ? "text-emerald-400" : "text-destructive",
    );
</script>

<div class="rounded-lg bg-card border border-border p-3 flex flex-col gap-2 shadow-2xs">
    <div class="flex items-center justify-start gap-2">
        <span class="rounded-lg w-9 h-9 bg-accent text-primary flex items-center justify-center">
            <HugeiconsIcon {icon} size={20} />
        </span>
        <div class="flex flex-col gap-0.5">
            <p class="prose prose-lg font-bold text-foreground leading-none">{value}</p>
            <p class="prose prose-sm text-muted-foreground leading-none">{label}</p>
        </div>
    </div>
    {#if trendLabel}
        <Separator data-horizontal />
        <p class="prose prose-sm {trendClass}">{trendLabel}</p>
    {/if}
</div>
