<script lang="ts">
    import {
        ChevronLeftIcon,
        Dumbbell01Icon,
        InformationCircleIcon,
        PencilEdit02Icon,
        Restaurant01Icon,
    } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Avatar, AvatarFallback, AvatarImage, Badge, Button, Progress, Skeleton } from "@fitness/ui";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import PageHeader from "#lib/components/shared/page-header.svelte";
    import { page } from "$app/state";
    import PlanSessionCard from "#lib/features/plan/components/plan-session-card.svelte";
    import { dayName, progressPercent, currentSessionNumber, isPlanEditable } from "#lib/features/plan/index.ts";
    import { getPlanDetailFn } from "#lib/features/plan/data.remote.ts";
    import type { PlanDetail } from "@fitness/schema";
    import { SvelteMap } from "svelte/reactivity";

    const planDetailP = $derived(getPlanDetailFn(page.params.planId as string));
    const detail = $derived<PlanDetail | undefined>(planDetailP.current);

    const mealDays = $derived.by(() => {
        if (!detail) return [];
        const groups = new SvelteMap<number, PlanDetail["meals"]>();
        for (const meal of detail.meals) {
            groups.set(meal.dayOfWeek, [...(groups.get(meal.dayOfWeek) ?? []), meal]);
        }
        return [...groups.entries()].map(([day, meals]) => ({ day, meals }));
    });

    function avatarFallback(name: string) {
        return (
            name
                .trim()
                .split(" ")
                .map((w) => w[0])
                .filter(Boolean)
                .slice(0, 2)
                .join(" ") || "ش"
        );
    }
</script>

<svelte:head>
    <title>جزئیات برنامه | GymLab</title>
</svelte:head>

<main class="flex flex-col flex-1">
    <PageHeader title="جزئیات برنامه" href="/plans" />
    {#if planDetailP.error}
        <div class="p-4 pt-10">
            <EmptyState
                icon={InformationCircleIcon}
                title="برنامه پیدا نشد"
                description="برنامه‌ای که دنبالش بودی وجود ندارد یا به تو تعلق ندارد"
            />
        </div>
    {:else if !detail}
        <div class="flex flex-col gap-3 p-4 pt-0">
            <Skeleton class="w-full h-14 rounded-lg" />
            <Skeleton class="w-full h-16 rounded-lg" />
            <Skeleton class="w-full h-14 rounded-lg" />
            <Skeleton class="w-full h-14 rounded-lg" />
        </div>
    {:else}
        <header class="px-4 flex flex-col gap-1">
            <h2 class="prose prose-lg text-foreground font-bold truncate">
                {detail.plan.title}
                <Badge variant="outline">{detail.plan.type === "workout" ? "تمرینی" : "غذایی"}</Badge>
            </h2>
            {#if detail.plan.description}
                <p class="prose prose-sm text-muted-foreground">{detail.plan.description}</p>
            {/if}
            <p class="prose prose-sm text-muted-foreground">
                مدت برنامه: {detail.plan.duration} هفته
            </p>
        </header>
        <a
            href={`/trainees/${detail.trainee.id}`}
            class="mx-4 mt-4 rounded-lg bg-card border border-border p-3 flex items-center gap-3 shadow-2xs active:translate-y-px"
            aria-label={`مشاهده ورزشکار ${detail.trainee.name}`}
        >
            <Avatar class="w-11 h-11 shrink-0">
                <AvatarImage src={detail.trainee.image ?? undefined} alt={detail.trainee.name} />
                <AvatarFallback>{avatarFallback(detail.trainee.name)}</AvatarFallback>
            </Avatar>
            <div class="flex flex-col min-w-0 flex-1">
                <p class="prose prose-sm text-foreground truncate">{detail.trainee.name}</p>
                {#if detail.plan.type === "workout"}
                    <p class="prose prose-sm text-muted-foreground truncate select-none">
                        {#if currentSessionNumber(detail.progress)}
                            جلسه {currentSessionNumber(detail.progress)} از
                            {detail.progress.totalSessions}
                        {:else}
                            همه جلسات تمام شده
                        {/if}
                    </p>
                    <Progress value={progressPercent(detail.progress)} class="h-1.5" />
                {/if}
            </div>
            <HugeiconsIcon icon={ChevronLeftIcon} size={20} class="text-foreground shrink-0" />
        </a>
        {#if detail.plan.type === "workout"}
            <section class="p-4 pb-6 flex flex-col gap-2" aria-label="جلسات برنامه">
                <h3 class="prose prose-lg text-foreground font-medium">جلسات برنامه</h3>
                {#if detail.sessions.length === 0}
                    <EmptyState icon={Dumbbell01Icon} title="جلسه‌ای ثبت نشده" description="این برنامه هنوز جلسه‌ای ندارد" />
                {:else}
                    {#each detail.sessions as session (session.id)}
                        <PlanSessionCard {session} />
                    {/each}
                {/if}
            </section>
        {:else}
            <section class="p-4 pb-6 flex flex-col gap-2" aria-label="وعده‌های غذایی">
                <h3 class="prose prose-lg text-foreground font-medium">وعده‌های غذایی</h3>
                {#if mealDays.length === 0}
                    <EmptyState icon={Restaurant01Icon} title="وعده‌ای ثبت نشده" description="این برنامه هنوز وعده غذایی ندارد" />
                {:else}
                    {#each mealDays as { day, meals } (day)}
                        <div class="rounded-lg bg-card border border-border p-3 flex flex-col shadow-2xs">
                            <p class="prose prose-sm text-foreground font-medium border-b border-border pb-1 mb-1">
                                {dayName(day)}
                            </p>
                            <ul class="flex flex-col divide-y divide-border">
                                {#each meals as meal (meal.id)}
                                    <li class="flex items-center justify-between gap-2 py-1">
                                        <div class="flex flex-col min-w-0">
                                            <p class="prose prose-sm text-foreground truncate">
                                                {meal.name}
                                            </p>
                                            {#if meal.description}
                                                <p class="prose prose-sm text-muted-foreground truncate">
                                                    {meal.description}
                                                </p>
                                            {/if}
                                        </div>
                                        {#if meal.calories !== null}
                                            <span
                                                class="prose prose-sm text-muted-foreground whitespace-nowrap shrink-0 select-none"
                                            >
                                                {meal.calories} کالری
                                            </span>
                                        {/if}
                                    </li>
                                {/each}
                            </ul>
                        </div>
                    {/each}
                {/if}
            </section>
        {/if}
        <div class="sticky bottom-0 bg-background p-4 mt-auto">
            {#if isPlanEditable(detail)}
                <Button href={`/plans/${detail.plan.id}/edit`} class="w-full">
                    <HugeiconsIcon icon={PencilEdit02Icon} size={18} />
                    ویرایش برنامه
                </Button>
            {:else if detail.plan.type === "workout" && !detail.plan.completedAt && !detail.plan.endedReason}
                <p class="px-4 mt-4 prose prose-sm text-muted-foreground" role="status">
                    این برنامه شروع شده و دیگر قابل ویرایش نیست
                </p>
            {/if}
        </div>
    {/if}
</main>
