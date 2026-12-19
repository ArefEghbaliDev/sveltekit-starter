<script lang="ts">
    import type { PlanSession } from "@fitness/schema";
    import { ChevronLeftIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";

    type Props = {
        isCurrent: boolean;
        inProgress?: boolean;
        session: PlanSession;
    };

    let props: Props = $props();
</script>

<a
    href={`/plan/${props.session.planId}/sessions/${props.session.id}`}
    class={cn(
        "rounded-lg p-2 bg-secondary border flex items-center justify-between transition-transform duration-150 active:scale-[0.99]",
        {
            "border-accent-foreground": props.isCurrent,
        },
    )}
>
    <div class="flex items-center justify-start gap-2">
        <div
            class={cn("rounded-lg w-12 h-12 bg-accent flex items-center justify-center leading-none", {
                "bg-primary text-primary-foreground": props.isCurrent,
            })}
        >
            {props.session.position}
        </div>
        <div class="flex flex-col">
            <p class="prose prose-sm text-muted-foreground select-none">
                جلسه {props.session.position}
                {#if props.inProgress}
                    . در حال تمرین
                {:else if props.isCurrent}
                    . جلسه فعلی
                {/if}
            </p>
            <p class="prose text-foreground select-none">{props.session.name}</p>
            {#if props.session.notes}
                <p class="prose prose-xs text-muted-foreground truncate select-none">
                    {props.session.notes}
                </p>
            {/if}
        </div>
    </div>
    <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground" />
</a>
