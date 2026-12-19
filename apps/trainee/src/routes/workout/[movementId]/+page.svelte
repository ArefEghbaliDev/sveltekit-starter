<script lang="ts">
    import { page } from "$app/state";
    import BackButton from "#lib/components/shared/back-button.svelte";
    import { getWorkoutMovementFn } from "#lib/features/workout/data.remote.ts";
    import MovementTimer from "#lib/features/workout/components/movement-timer.svelte";
    import { Badge, Button, MovementVideo, Progress, Separator, Skeleton } from "@fitness/ui";

    const movementId = $derived(page.params.movementId);
    let drawerOpen = $state(false);
</script>

<svelte:head>
    <title>جزئیات حرکت | GymLab</title>
</svelte:head>

<main class="flex flex-col flex-1 min-h-dvh">
    <svelte:boundary>
        {@const details = await getWorkoutMovementFn({ movementId: movementId! })}
        <header class="flex items-center justify-center gap-2 relative p-4">
            <BackButton />
            <div class="flex flex-col items-center">
                <p class="prose prose-sm text-muted-foreground text-center leading-none">
                    {`جلسه ${details.session.position} · ${details.session.name}`}
                </p>
                <h1 class="prose font-medium text-center text-foreground">
                    {`حرکت ${details.progress.index} از ${details.progress.total}`}
                </h1>
                {#if details.isReadOnly}
                    <Badge variant="muted">جلسه تکمیل شده</Badge>
                {/if}
            </div>
        </header>
        <section class="px-4 flex flex-col gap-2" aria-label="پیشرفت جلسه">
            <div class="flex items-center justify-between">
                <p class="prose prose-sm text-muted-foreground">پیشرفت جلسه</p>
                <p class="prose prose-sm text-muted-foreground">
                    {`${details.progress.completed} از ${details.progress.total} حرکت`}
                </p>
            </div>
            <Progress
                value={details.progress.total > 0 ? (details.progress.completed / details.progress.total) * 100 : 0}
                class="h-1.5"
                aria-label={`پیشرفت جلسه، ${details.progress.completed} از ${details.progress.total} حرکت تکمیل شده`}
            />
        </section>
        <section class="p-4" aria-label="ویدیوی حرکت">
            <MovementVideo
                src={details.videoId
                    ? `/api/videos/${details.videoId}/stream`
                    : details.isPublicVideo
                      ? `/api/movements/${details.movement.id}/stream`
                      : undefined}
                poster={details.hasThumbnail ? `/api/videos/thumbnails/${details.movement.id}` : undefined}
                label="ویدیوی حرکت"
            />
        </section>
        <section class="px-4 pb-4 flex flex-col gap-3" aria-label="جزئیات حرکت">
            {#if details.movement.categories.length > 0 || details.movement.supersetGroup !== null}
                <div class="flex flex-wrap items-center gap-1">
                    {#if details.movement.supersetGroup !== null}
                        <Badge variant="primary">
                            سوپرست {details.movement.supersetGroup}
                        </Badge>
                    {/if}
                    {#each details.movement.categories as category (category)}
                        <Badge>{category}</Badge>
                    {/each}
                </div>
            {/if}
            <h2 class="prose prose-2xl font-bold text-foreground">{details.movement.name}</h2>
            <div class="rounded-lg bg-secondary border w-full p-2 flex items-center gap-2">
                <div class="flex flex-col items-center justify-center">
                    <p class="prose prose-lg font-medium text-foreground">
                        {details.movement.sets}
                    </p>
                    <p class="prose prose-sm text-muted-foreground">ست</p>
                </div>
                <Separator orientation="vertical" />
                <div class="flex flex-col items-center justify-center">
                    <p class="prose prose-lg font-medium text-foreground">
                        {details.movement.reps}
                    </p>
                    <p class="prose prose-sm text-muted-foreground">تکرار</p>
                </div>
            </div>
            {#if details.movement.supersetGroup !== null}
                <p class="prose prose-sm text-muted-foreground">
                    این حرکت بخشی از سوپرست {details.movement.supersetGroup} است؛ حرکت‌های این گروه را پشت سر هم انجام بده.
                </p>
            {/if}
            {#if details.movement.description}
                <div class="flex flex-col gap-1">
                    <h3 class="prose prose-lg text-foreground font-medium">نکات اجرا</h3>
                    <p class="prose prose-sm text-foreground">{details.movement.description}</p>
                </div>
            {/if}
            {#if details.nextMovement}
                <div class="rounded-lg bg-secondary border p-4 flex items-center justify-between gap-2">
                    <div class="flex flex-col">
                        <p class="prose prose-sm text-muted-foreground">حرکت بعدی</p>
                        <p class="prose font-bold text-foreground">{details.nextMovement.name}</p>
                    </div>
                    <div class="flex flex-col items-end">
                        <p class="prose prose-sm text-muted-foreground">
                            {details.nextMovement.sets} ست
                        </p>
                        <p class="prose prose-sm text-muted-foreground">
                            {details.nextMovement.reps} تکرار
                        </p>
                    </div>
                </div>
            {/if}
        </section>
        {#key details.movement.id}
            <MovementTimer
                bind:open={drawerOpen}
                sessionId={details.session.id}
                readOnly={details.isReadOnly}
                movement={details.movement}
                serverNow={details.serverNow}
                progress={{
                    index: details.progress.index,
                    total: details.progress.total,
                    completed: details.progress.completed,
                }}
                nextMovement={details.nextMovement
                    ? {
                          id: details.nextMovement.id,
                          name: details.nextMovement.name,
                          sets: details.nextMovement.sets,
                          reps: details.nextMovement.reps,
                      }
                    : null}
            />
        {/key}
        <div class="mt-auto sticky bottom-0 inset-x-0 z-10 bg-background/95 backdrop-blur p-4 border-t border-border">
            <Button type="button" size="lg" class="w-full" onclick={() => (drawerOpen = true)}>
                {details.movement.status === "not_started" ? "شروع حرکت" : details.isReadOnly ? "مشاهده تایمر" : "تایمر حرکت"}
            </Button>
        </div>
        {#snippet pending()}
            <div class="flex flex-col gap-4">
                <header class="flex items-center justify-center relative p-4">
                    <BackButton />
                    <div class="flex flex-col items-center gap-1">
                        <Skeleton class="w-28 h-4 rounded-lg" />
                        <Skeleton class="w-20 h-6 rounded-lg" />
                    </div>
                </header>
                <div class="px-4 flex flex-col gap-2">
                    <Skeleton class="w-full h-4 rounded-lg" />
                    <Skeleton class="w-full h-1.5 rounded-full" />
                </div>
                <div class="p-4">
                    <Skeleton class="w-full aspect-video rounded-lg" />
                </div>
                <div class="px-4 flex flex-col gap-3">
                    <Skeleton class="w-32 h-8 rounded-lg" />
                    <Skeleton class="w-full h-24 rounded-lg" />
                    <Skeleton class="w-full h-20 rounded-lg" />
                </div>
            </div>
        {/snippet}
        {#snippet failed(_, reset)}
            <div class="flex flex-col gap-2 items-center justify-center p-4 m-auto text-center">
                <h4 class="prose prose-lg font-bold text-foreground">حرکت پیدا نشد</h4>
                <p class="prose text-muted-foreground">این حرکت در برنامه فعلی تو وجود ندارد.</p>
                <Button type="button" onclick={reset}>تلاش دوباره</Button>
            </div>
        {/snippet}
    </svelte:boundary>
</main>
