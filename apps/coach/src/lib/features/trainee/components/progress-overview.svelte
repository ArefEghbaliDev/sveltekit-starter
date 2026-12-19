<script lang="ts">
    import { Avatar, AvatarFallback, AvatarImage, Button, Progress, Skeleton } from "@fitness/ui";

    import { ChevronLeftIcon, User03Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { getTraineesProgressOverview } from "../data.remote";
    import type { TraineeProgressOverview } from "@fitness/schema";

    const progressOverview = getTraineesProgressOverview();
</script>

{#snippet TraineeProgress(overview: TraineeProgressOverview)}
    <a href={`/trainees/${overview.traineeId}`} class="flex items-center justify-start gap-2 rounded-lg bg-card border p-2">
        <Avatar class="w-11 h-11">
            <AvatarFallback>
                <HugeiconsIcon icon={User03Icon} size={20} />
            </AvatarFallback>
            <AvatarImage src={overview.image} alt={overview.name} />
        </Avatar>
        <div class="flex flex-col flex-1">
            <p class="prose text-foreground">{overview.name}</p>
            <p class="prose prose-sm text-muted-foreground">تمرین . هفته 4</p>
            <Progress value={Math.floor((overview.reachedSessions / overview.totalSessions) * 100)} />
        </div>
        <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground" />
    </a>
{/snippet}

<section class="flex flex-col gap-2 p-4">
    <div class="flex items-center justify-between">
        <h4 class="prose text-foreground font-medium">پیشرفت ورزشکارها</h4>
        <Button type="button" variant="link" size="xs" href="/trainees">
            مشاهده همه
            <HugeiconsIcon icon={ChevronLeftIcon} size={16} />
        </Button>
    </div>
    <div class="flex flex-col gap-2">
        {#if progressOverview.error}
            <div></div>
        {:else if progressOverview.loading}
            <Skeleton class="w-full h-23" />
            <Skeleton class="w-full h-23" />
            <Skeleton class="w-full h-23" />
        {:else}
            {#if progressOverview.current!.length > 0}
                {#each progressOverview.current as overview}
                    {@render TraineeProgress(overview)}
                {/each}
            {:else}
                <div class="rounded-md bg-secondary border p-2">
                    <p class="prose prose-sm text-muted-foreground text-center">هنوز ورزشکار با برنامه نداری</p>
                </div>
            {/if}
        {/if}
    </div>
</section>
