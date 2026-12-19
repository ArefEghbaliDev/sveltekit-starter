<script lang="ts">
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
    import { Button } from "@fitness/ui";
    import NotificationBell from "#lib/features/notifications/components/notification-bell.svelte";
    import type { Snippet } from "svelte";

    type Props = {
        title: string;
        href?: string;
        children?: Snippet;
    };

    let { title, href, children }: Props = $props();
</script>

<div class="flex items-center justify-center relative p-4">
    {#if href}
        <Button type="button" variant="outline" size="icon" class="absolute right-4" {href}>
            <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
        </Button>
    {/if}
    <div class="absolute left-4">
        <NotificationBell />
    </div>
    <h4 class="prose prose-lg text-foreground font-medium">{title}</h4>
    {@render children?.()}
</div>
