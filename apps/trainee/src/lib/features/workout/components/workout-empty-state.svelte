<script lang="ts">
    import { Button } from "@fitness/ui";
    import { Dumbbell01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";

    type Props = {
        title: string;
        description: string;
        actionLabel?: string;
        actionHref?: string;
    };

    let { title, description, actionLabel, actionHref }: Props = $props();
</script>

<div class="flex flex-col items-center justify-center gap-3 text-center py-12 px-4">
    <span class="w-16 h-16 rounded-full bg-accent text-primary flex items-center justify-center" aria-hidden="true">
        <HugeiconsIcon icon={Dumbbell01Icon} size={28} />
    </span>
    <h2 class="prose prose-lg font-bold text-foreground">{title}</h2>
    <p class="prose prose-sm text-muted-foreground max-w-64">{description}</p>
    {#if actionHref && actionLabel}
        <Button href={actionHref} variant="link" class="mt-2">
            <HugeiconsIcon icon={Dumbbell01Icon} size={20} />
            {actionLabel}
        </Button>
    {/if}
</div>
