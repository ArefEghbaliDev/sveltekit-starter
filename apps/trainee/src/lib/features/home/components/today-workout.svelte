<script lang="ts">
    import { Badge, Button } from "@fitness/ui";
    import { Calendar01Icon, ChevronLeftIcon, Dumbbell01Icon, PlayIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { CurrentSession } from "../types.ts";

    type Props = { session: CurrentSession };

    const { session }: Props = $props();

    const sessionHref = $derived(`/plan/${session.planId}/sessions/${session.id}`);
    const movement = $derived(session.movement);
</script>

<div class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
        <div class="flex flex-col">
            {#if movement}
                <p class="prose prose-sm text-muted-foreground leading-none">
                    {movement.status === "not_started" ? "بعدی" : "در حال تمرین"}
                </p>
            {/if}
            <p class="prose prose-lg font-medium text-foreground">تمرین امروز</p>
        </div>
        <Button type="button" variant="link" size="xs" href={sessionHref}>
            مشاهده جلسه
            <HugeiconsIcon icon={ChevronLeftIcon} size={20} />
        </Button>
    </div>
    <div class="rounded-lg p-4 relative w-full aspect-square bg-accent workout-container">
        <div class="flex flex-col gap-4 absolute bottom-0 inset-x-0 w-full p-4">
            {#if movement && movement.categories.length}
                <div class="flex items-center justify-start gap-1">
                    {#each movement.categories as category (category)}
                        <Badge variant="primary">{category}</Badge>
                    {/each}
                </div>
            {/if}
            <div class="flex items-center justify-between">
                <div class="flex flex-col gap-4">
                    <h4 class="prose prose-xl text-foreground font-bold">{session.name}</h4>
                    <div class="flex items-center justify-start gap-4 text-foreground">
                        <div class="flex items-center justify-start gap-2">
                            <HugeiconsIcon icon={Calendar01Icon} size={16} />
                            <span class="prose prose-sm text-foreground">{`جلسه ${session.position}`}</span>
                        </div>
                        {#if movement}
                            <div class="flex items-center justify-start gap-2">
                                <HugeiconsIcon icon={Dumbbell01Icon} size={16} />
                                <span class="prose prose-sm text-foreground"
                                    >{`تمرین ${movement.position} از ${session.totalMovements}`}</span
                                >
                            </div>
                        {/if}
                    </div>
                </div>
                <Button type="button" variant="default" size="icon-lg" href={sessionHref}>
                    <HugeiconsIcon icon={PlayIcon} size={20} />
                </Button>
            </div>
        </div>
    </div>
</div>

<style>
    .workout-container {
        background: linear-gradient(to bottom, transparent, rgba(0, 0, 0, 0.5) 50%), url("/images/workout_bg.jpg");
        background-size: cover;
    }
</style>
