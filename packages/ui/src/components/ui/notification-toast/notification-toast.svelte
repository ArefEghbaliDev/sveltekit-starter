<script lang="ts">
    import type { Snippet } from "svelte";
    import { Cancel01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Button } from "../button/index.ts";

    let {
        title,
        message,
        href,
        closeToast = () => {},
        children,
    }: {
        title: string;
        message: string;
        href: string;
        closeToast?: () => void;
        children?: Snippet;
    } = $props();
</script>

<div class="pointer-events-auto flex w-full items-start gap-3 rounded-lg border bg-popover p-3 text-popover-foreground shadow-lg">
    {#if children}
        <div class="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true">
            {@render children()}
        </div>
    {/if}
    <div class="min-w-0 flex-1">
        <p class="text-sm leading-5 font-semibold">{title}</p>
        <p class="mt-0.5 text-sm text-muted-foreground">{message}</p>
        <Button variant="outline" size="sm" class="mt-2" {href} onclick={closeToast}>مشاهده</Button>
    </div>
    <button
        type="button"
        aria-label="بستن"
        class="-m-1 shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
        onclick={closeToast}
    >
        <HugeiconsIcon icon={Cancel01Icon} size={16} />
    </button>
</div>
