<script lang="ts">
    import { ChevronLeftIcon, Dumbbell01Icon, Restaurant01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { Plan } from "@fitness/schema";

    type Props = { plan: Plan };

    let { plan }: Props = $props();
</script>

<a
    href={`/plans/${plan.id}`}
    class="rounded-lg flex items-center justify-start gap-2 bg-card border p-2 transition-[transform,background-color] duration-150 active:scale-[0.99] active:bg-accent"
>
    <span class="w-12 h-12 rounded-lg bg-accent flex items-center justify-center text-primary">
        <HugeiconsIcon icon={plan.type === "workout" ? Dumbbell01Icon : Restaurant01Icon} size={20} />
    </span>
    <div class="flex flex-col">
        <p class="prose prose-sm text-foreground truncate font-medium">{plan.title}</p>
        <p class="prose prose-sm text-muted-foreground">{plan.traineeName}</p>
    </div>
    <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground mr-auto" />
</a>
