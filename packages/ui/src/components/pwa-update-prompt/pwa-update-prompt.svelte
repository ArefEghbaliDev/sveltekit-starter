<script lang="ts">
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Cancel01Icon } from "@hugeicons/core-free-icons";
    import { cn } from "#ui/utils.js";
    import { Button } from "#ui/components/ui/button/index.js";

    let {
        open = false,
        class: className,
        onupdate,
        ondismiss,
    }: {
        open?: boolean;
        class?: string;
        onupdate: () => void;
        ondismiss: () => void;
    } = $props();
</script>

{#if open}
    <div
        role="status"
        aria-live="polite"
        class={cn(
            "w-full flex items-center gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur",
            className,
        )}
    >
        <p class="flex-1 text-sm leading-6">نسخه جدید آماده است.</p>
        <Button size="sm" onclick={onupdate}>بروزرسانی</Button>
        <button
            type="button"
            aria-label="بستن"
            class="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onclick={ondismiss}
        >
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
        </button>
    </div>
{/if}
