<script lang="ts">
    import { Avatar, AvatarFallback, AvatarImage, Badge } from "@fitness/ui";
    import { ChevronLeftIcon, StarIcon, User02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { coachRankLabel } from "#lib/coach-rank.ts";

    type Props = {
        coach: {
            name: string;
            image: string | null;
            rank: number | null;
        };
    };

    let { coach }: Props = $props();

    const rankLabel = $derived(coachRankLabel(coach.rank));
</script>

<a
    href="/coach"
    class="bg-card border border-accent-foreground border-dashed p-2 rounded-lg flex flex-col gap-2 transition-transform duration-150 active:translate-y-px active:scale-[0.99]"
    aria-label={`مشاهده اطلاعات ${coach.name}`}
>
    <div class="flex items-center justify-between">
        <h4 class="prose prose-lg font-medium text-foreground">مربی تو</h4>
        <span class="prose prose-sm text-primary inline-flex items-center gap-1">
            بیشتر
            <HugeiconsIcon icon={ChevronLeftIcon} size={18} />
        </span>
    </div>
    <div class="flex items-center justify-between">
        <div class="flex items-center justify-start gap-2">
            <Avatar class="w-10 h-10">
                <AvatarImage src={coach.image} alt={coach.name} />
                <AvatarFallback>
                    <HugeiconsIcon icon={User02Icon} size={20} />
                </AvatarFallback>
            </Avatar>
            <p class="prose text-foreground">{coach.name}</p>
        </div>
        {#if rankLabel}
            <Badge variant="primary">
                {#if coach.rank === 1}
                    <HugeiconsIcon icon={StarIcon} size={20} class="fill-primary-foreground" />
                {/if}
                {rankLabel}
            </Badge>
        {/if}
    </div>
</a>
