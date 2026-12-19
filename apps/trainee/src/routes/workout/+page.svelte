<script lang="ts">
    import { page } from "$app/state";
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import { getActiveWorkoutFn } from "#lib/features/workout/data.remote.ts";
    import { WorkoutEmptyState, WorkoutMovementRow } from "#lib/features/workout/index.ts";
    import { formatDuration, groupMovementsBySuperset } from "#lib/features/workout/utils.ts";
    import { Badge, Button, Progress, Skeleton } from "@fitness/ui";
    import { CheckIcon, CheckmarkBadge01Icon, ChevronLeftIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import BackButton from "#lib/components/shared/back-button.svelte";
    import { fly } from "svelte/transition";

    const completedId = $derived(page.url.searchParams.get("completed"));
</script>

<svelte:head>
    <title>تمرین | GymLab</title>
</svelte:head>

<header class="flex items-center justify-center p-4 relative">
    <BackButton />
    <p class="prose prose-lg font-medium text-foreground">تمرین</p>
</header>
<main class="p-4 flex flex-col gap-4 min-h-dvh">
    <svelte:boundary>
        {@const workout = await getActiveWorkoutFn()}
        {@const completedSession =
            workout.state === "no_plan" ? undefined : workout.history.find((item) => item.sessionId === completedId)}
        {#if workout.state === "no_plan"}
            <WorkoutEmptyState
                title="برنامه فعالی نداری"
                description="برای شروع تمرین، از مربیت درخواست برنامه بده."
                actionLabel="درخواست برنامه"
                actionHref="/request-plan"
            />
        {:else}
            {#if completedId}
                <div class="rounded-lg bg-primary/10 border border-primary/20 p-4 flex items-start gap-3" role="status">
                    <span
                        class="pop-in w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0"
                        aria-hidden="true"
                    >
                        <HugeiconsIcon icon={CheckmarkBadge01Icon} size={20} />
                    </span>
                    <div class="flex flex-col gap-1">
                        <p class="prose font-medium text-foreground">جلسه تکمیل شد</p>
                        <p class="prose prose-sm text-muted-foreground">تمرین این جلسه رو با موفقیت تموم کردی.</p>
                        {#if completedSession}
                            <Button
                                href={`/plan/${completedSession.planId}/sessions/${completedSession.sessionId}`}
                                variant="outline"
                                size="sm"
                                class="mt-1 self-start"
                            >
                                مشاهده جلسه
                            </Button>
                        {/if}
                    </div>
                </div>
            {/if}
            {#if workout.state === "completed"}
                <section
                    class="rounded-xl border border-primary/25 bg-secondary p-4 flex flex-col gap-3"
                    aria-label="پایان برنامه"
                >
                    <div class="flex flex-col gap-1">
                        <p class="prose prose-sm text-muted-foreground">برنامه تموم شد</p>
                        <h2 class="prose prose-lg font-medium text-foreground">همه جلسات برنامه‌ت رو تکمیل کردی</h2>
                        <p class="prose prose-sm text-muted-foreground">
                            می‌تونی سابقه تمرین‌هات رو ببینی یا از مربیت برنامه جدید بگیری.
                        </p>
                    </div>
                    <Button href="/plan" variant="outline" size="sm" class="self-start">مشاهده برنامه</Button>
                </section>
            {:else}
                <section class="rounded-xl bg-secondary border p-4 flex flex-col gap-3" aria-label="جلسه فعلی">
                    <div class="flex items-start justify-between gap-2">
                        <div class="flex flex-col">
                            <h2 class="prose prose-lg font-medium text-foreground">
                                {workout.session.name}
                            </h2>
                            <p class="prose prose-sm text-muted-foreground">
                                {`هفته ${workout.completion.currentWeek} · جلسه ${workout.completion.currentSessionPosition}`}
                            </p>
                        </div>
                        {#if workout.session.startedAt}
                            <Badge variant="primary">در حال تمرین</Badge>
                        {:else}
                            <Badge variant="muted">{`هفته ${workout.completion.currentWeek}`}</Badge>
                        {/if}
                    </div>
                    <div class="flex flex-col gap-2">
                        <div class="flex items-center justify-between">
                            <p class="prose prose-sm text-muted-foreground">پیشرفت جلسه</p>
                            <p class="prose prose-sm text-muted-foreground">
                                {`${workout.progress.completed} از ${workout.progress.total} حرکت`}
                            </p>
                        </div>
                        <Progress
                            value={workout.progress.total > 0 ? (workout.progress.completed / workout.progress.total) * 100 : 0}
                            class="h-1.5"
                            aria-label={`پیشرفت جلسه، ${workout.progress.completed} از ${workout.progress.total} حرکت تکمیل شده`}
                        />
                    </div>
                </section>
                <section class="flex flex-col gap-2" aria-label="حرکات این جلسه">
                    <h2 class="prose prose-lg font-medium text-foreground">حرکات این جلسه</h2>
                    {#if workout.movements.length === 0}
                        <p class="prose prose-sm text-muted-foreground text-center p-4">حرکتی برای این جلسه ثبت نشده</p>
                    {:else}
                        {@const blocks = groupMovementsBySuperset(workout.movements)}
                        <ul class="flex flex-col gap-2" aria-label="حرکات این جلسه">
                            {#each blocks as block, i (block.kind === "single" ? block.movement.id : `group-${block.group}`)}
                                {#if block.kind === "single"}
                                    <li
                                        class="rounded-lg bg-card border border-border overflow-clip"
                                        in:fly={{
                                            y: 12,
                                            duration: 250,
                                            delay: Math.min(i * 40, 240),
                                        }}
                                    >
                                        <WorkoutMovementRow {...block.movement} />
                                    </li>
                                {:else}
                                    <li
                                        class="rounded-lg bg-secondary/40 border border-accent overflow-clip"
                                        in:fly={{
                                            y: 12,
                                            duration: 250,
                                            delay: Math.min(i * 40, 240),
                                        }}
                                    >
                                        <div class="flex items-center gap-2 px-3 pt-3">
                                            <Badge variant="primary">
                                                سوپرست {block.group}
                                            </Badge>
                                            <p class="prose prose-xs text-muted-foreground">این حرکت‌ها را پشت سر هم انجام بده</p>
                                        </div>
                                        <ul class="divide-y divide-border">
                                            {#each block.movements as item (item.id)}
                                                <li><WorkoutMovementRow {...item} /></li>
                                            {/each}
                                        </ul>
                                    </li>
                                {/if}
                            {/each}
                        </ul>
                    {/if}
                </section>
            {/if}
            {#if workout.history.length > 0}
                <section class="flex flex-col gap-2" aria-label="سابقه جلسات">
                    <div class="flex items-center justify-between">
                        <h2 class="prose prose-lg font-medium text-foreground">سابقه جلسات</h2>
                        {#if workout.history.length > 3}
                            <Button href="/plan" variant="link" size="sm">همه جلسات</Button>
                        {/if}
                    </div>
                    <ul class="rounded-lg bg-card border border-border divide-y divide-border overflow-clip">
                        {#each workout.history.slice(0, 3) as item, i (item.id)}
                            <li
                                in:fly={{
                                    y: 12,
                                    duration: 250,
                                    delay: Math.min(i * 40, 240),
                                }}
                            >
                                <a
                                    href={`/plan/${item.planId}/sessions/${item.sessionId}`}
                                    class="p-3 flex items-center justify-between gap-3 min-h-14 hover:bg-muted/50 transition-colors"
                                    aria-label={`${item.name}، هفته ${item.weekNumber} جلسه ${item.position}، تکمیل شده${
                                        item.durationSec !== null ? `، زمان ${formatDuration(item.durationSec)}` : ""
                                    }`}
                                >
                                    <div class="flex items-center gap-3 min-w-0">
                                        <span
                                            class="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0"
                                            aria-hidden="true"
                                        >
                                            <HugeiconsIcon icon={CheckIcon} size={16} />
                                        </span>
                                        <div class="flex flex-col min-w-0">
                                            <p class="prose text-foreground truncate">
                                                {item.name}
                                            </p>
                                            <p class="prose prose-sm text-muted-foreground">
                                                {`هفته ${item.weekNumber} · جلسه ${item.position}`}
                                            </p>
                                        </div>
                                    </div>
                                    <div class="flex items-center gap-1 shrink-0">
                                        {#if item.durationSec !== null}
                                            <span class="prose prose-sm text-muted-foreground tabular-nums">
                                                {formatDuration(item.durationSec)}
                                            </span>
                                        {/if}
                                        <HugeiconsIcon icon={ChevronLeftIcon} size={18} class="text-muted-foreground" />
                                    </div>
                                </a>
                            </li>
                        {/each}
                    </ul>
                </section>
            {/if}
            {#if workout.state === "active" && workout.cta.href}
                <div class="mt-auto sticky bottom-0 z-10 bg-background/95 backdrop-blur py-2">
                    <Button href={workout.cta.href} size="lg" class="w-full">
                        {workout.cta.label}
                    </Button>
                </div>
            {/if}
        {/if}
        {#snippet pending()}
            <div class="flex flex-col gap-4">
                <Skeleton class="w-full h-36 rounded-xl" />
                <div class="flex flex-col gap-2">
                    <Skeleton class="w-32 h-6 rounded-lg" />
                    {#each [0, 1, 2] as row (row)}
                        <Skeleton class="w-full h-16 rounded-lg" />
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
