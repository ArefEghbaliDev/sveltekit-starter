<script lang="ts">
    import BackButton from "#lib/components/shared/back-button.svelte";
    import { getSessionMovementsFn, getSessionOverviewFn } from "#lib/features/plan/data.remote.ts";
    import { SessionMovements } from "#lib/features/plan/index.ts";
    import { toMovementStatus } from "#lib/features/workout/utils.ts";
    import { page } from "$app/state";
    import { Badge, Button, Progress, Skeleton } from "@fitness/ui";

    const planId = $derived(page.params.planId);
    const sessionId = $derived(page.params.sessionId);
</script>

<svelte:head>
    <title>جزئیات جلسه | GymLab</title>
</svelte:head>

<main class="flex flex-col flex-1 min-h-dvh">
    <svelte:boundary>
        {@const overview = await getSessionOverviewFn({ planId: planId!, sessionId: sessionId! })}
        {@const movements = await getSessionMovementsFn({ planId: planId!, sessionId: sessionId! })}
        {@const normalized = movements.map((item) => ({
            ...item,
            status: toMovementStatus(item.status),
        }))}
        {@const target =
            normalized.find((item) => item.status === "in_progress") ?? normalized.find((item) => item.status !== "completed")}
        <header class="flex items-center justify-center relative p-4">
            <div class="flex flex-col items-center gap-1">
                <p class="prose prose-sm text-muted-foreground text-center leading-none">
                    جلسه {overview.session.position}
                </p>
                <h1 class="prose prose-lg font-medium text-center text-foreground">
                    {overview.session.name}
                </h1>
                <div class="flex items-center justify-center gap-1 flex-wrap">
                    {#if overview.isPlanComplete}
                        <Badge>برنامه تکمیل شده</Badge>
                    {:else if overview.isCurrent}
                        <Badge variant="primary">جلسه فعلی</Badge>
                    {/if}
                    {#if overview.sessionCompletedCount > 0}
                        <Badge variant="muted">
                            {`${overview.sessionCompletedCount} بار تکمیل شده`}
                        </Badge>
                    {/if}
                </div>
            </div>
            <BackButton />
        </header>
        <section class="px-4 flex flex-col gap-2" aria-label="پیشرفت برنامه">
            <div class="flex items-center justify-between">
                <p class="prose prose-sm text-muted-foreground">پیشرفت برنامه</p>
                <p class="prose prose-sm text-muted-foreground">
                    {overview.isPlanComplete ? "تکمیل شده" : `هفته ${overview.currentWeek} از ${overview.totalWeeks}`}
                </p>
            </div>
            <Progress
                value={overview.completionPercent}
                class="h-1.5"
                aria-label={`پیشرفت برنامه، ${overview.completionPercent} درصد تکمیل شده`}
            />
        </section>
        <section class="flex flex-col gap-2 p-4" aria-label="حرکات این جلسه">
            <h2 class="prose prose-lg text-foreground font-medium">حرکات این جلسه</h2>
            <SessionMovements planId={planId!} sessionId={sessionId!} isCurrent={overview.isCurrent} />
        </section>
        {#if overview.action && target}
            <div class="mt-auto sticky bottom-0 inset-x-0 z-10 p-4 bg-background">
                <Button href={`/workout/${target.id}`} size="lg" class="w-full">
                    {overview.action === "start" ? "شروع برنامه" : "ادامه تمرین"}
                </Button>
            </div>
        {/if}
        {#snippet pending()}
            <div class="flex flex-col gap-4">
                <div class="flex items-center justify-center relative p-4">
                    <Skeleton class="w-24 h-10 rounded-lg" />
                </div>
                <div class="px-4 flex flex-col gap-2">
                    <Skeleton class="w-full h-4 rounded-lg" />
                    <Skeleton class="w-full h-1.5 rounded-full" />
                </div>
                <div class="flex flex-col gap-2 p-4">
                    <Skeleton class="w-32 h-6 rounded-lg" />
                    {#each [0, 1, 2] as row (row)}
                        <Skeleton class="w-full h-14 rounded-lg" />
                    {/each}
                </div>
            </div>
        {/snippet}
        {#snippet failed(_, reset)}
            <div class="flex flex-col gap-2 items-center justify-center p-4 m-auto">
                <h4 class="prose prose-lg font-bold text-foreground">خطایی رخ داد</h4>
                <p class="prose text-muted-foreground">لطفا بعد از چند دقیقه دوباره امتحان کن</p>
                <Button type="button" onclick={reset}>تلاش دوباره</Button>
            </div>
        {/snippet}
    </svelte:boundary>
</main>
