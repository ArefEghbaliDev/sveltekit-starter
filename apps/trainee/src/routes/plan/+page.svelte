<script lang="ts">
    import { Button, CircularProgressbar, Separator, Skeleton } from "@fitness/ui";
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import type { PageProps } from "./$types";
    import { getPlanMealsFn, getPlanSessionsFn } from "#lib/features/plan/data.remote.ts";
    import { CoachCard, PlanHistory, PlanMeals, SessionCard } from "#lib/features/plan/index.ts";
    import BackButton from "#lib/components/shared/back-button.svelte";
    import { RequestForm } from "#lib/features/request-plan/index.ts";
    import { Tabs, TabsContent, TabsList, TabsTrigger } from "@fitness/ui";
    import { CoachSearch, CoachList } from "#lib/features/coach-connection/components/index.ts";
    import { refreshAll } from "$app/navigation";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { InfoIcon } from "@hugeicons/core-free-icons";
    import { fly } from "svelte/transition";

    const { data }: PageProps = $props();

    let activeTab: "code" | "city" = $state("code");
    let activePlanTab: "workout" | "diet" = $state("workout");
    // After a disconnect (no coach) with history, the history tab is the landing view.
    let activeMainTab: "current" | "history" = $derived(data.hasCoach || data.history.length === 0 ? "current" : "history");

    async function onCoachSearchSuccess() {
        await refreshAll();
    }
</script>

<svelte:head>
    <title>برنامه | GymLab</title>
</svelte:head>

<header class="flex items-center justify-center p-4 relative">
    <BackButton />
    <p class="prose prose-lg font-medium text-foreground">برنامه</p>
    <RequestForm hasCoach={data.hasCoach} activePlanTypes={data.activePlanTypes} />
</header>

{#snippet currentContent()}
    {#if !data.hasCoach}
        <div class="p-4 flex flex-col flex-1">
            <p class="prose prose-sm text-foreground inline-flex items-start gap-1">
                <HugeiconsIcon icon={InfoIcon} size={20} class="shrink-0" />
                هنوز مربی انتخاب نکردی، برای داشتن برنامه باید اول مربی داشته باشی.
            </p>
            <Tabs bind:value={activeTab} class="flex flex-col flex-1">
                <TabsList variant="line">
                    <TabsTrigger value="code">کد مربی</TabsTrigger>
                    <TabsTrigger value="city">مربیان شهر {data.city}</TabsTrigger>
                </TabsList>
                <TabsContent value="code" class="flex-1 flex flex-col gap-4">
                    <CoachSearch onSuccess={onCoachSearchSuccess} />
                </TabsContent>
                <TabsContent value="city" class="flex-1 flex flex-col gap-4">
                    <CoachList city={data.city} onSuccess={onCoachSearchSuccess} />
                </TabsContent>
            </Tabs>
        </div>
    {:else}
        <Tabs bind:value={activePlanTab} class="flex flex-col flex-1">
            <div class="px-4 pt-4">
                <TabsList variant="contained">
                    <TabsTrigger value="workout">تمرینی</TabsTrigger>
                    <TabsTrigger value="diet">غذایی</TabsTrigger>
                </TabsList>
            </div>
            <TabsContent value="workout">
                {#if data.plan}
                    <div class="p-4 flex flex-col flex-1">
                        <p class="prose prose-sm text-muted-foreground leading-none">برنامه تمرینی</p>
                        <h1 class="prose prose-2xl text-foreground font-bold">
                            {data.plan.title}
                        </h1>
                        {#if data.plan.description}
                            <p class="prose prose-sm text-muted-foreground">
                                {data.plan.description}
                            </p>
                        {/if}
                        <p class="prose prose-sm text-muted-foreground">
                            مدت برنامه: {data.plan.duration} هفته
                        </p>
                    </div>
                    {#if data.sessions.length && data.progress}
                        <section class="p-4">
                            <div class="rounded-xl bg-secondary border p-4 flex flex-col gap-2">
                                <div class="flex items-start justify-between">
                                    <div class="flex flex-col">
                                        <p class="prose prose-sm text-muted-foreground">
                                            {data.progress.isPlanComplete ? "پایان برنامه" : "جلسه فعلی"}
                                        </p>
                                        {#if data.progress.isPlanComplete}
                                            <h5 class="prose prose-lg text-foreground font-medium">برنامه تکمیل شد</h5>
                                            <p class="prose prose-sm text-muted-foreground">
                                                همه جلسات این برنامه رو تکمیل کردی.
                                            </p>
                                        {:else if data.currentSession}
                                            <h5 class="prose prose-lg text-foreground font-medium">
                                                {data.currentSession.name}
                                            </h5>
                                            <p class="prose prose-sm text-muted-foreground">
                                                {`هفته ${data.progress.currentWeek} · جلسه ${data.currentSession.position}`}
                                            </p>
                                        {/if}
                                    </div>
                                    <div class="w-22 h-22">
                                        <CircularProgressbar
                                            value={data.progress.completionPercent}
                                            info={data.progress.isPlanComplete ? "تکمیل" : `هفته ${data.progress.currentWeek}`}
                                            trackColor="var(--accent)"
                                            color="var(--primary)"
                                            thickness="8"
                                        />
                                    </div>
                                </div>
                                <Separator data-horizontal />
                                <div class="grid grid-cols-2 gap-4">
                                    <div class="flex flex-col items-center justify-center">
                                        <p class="prose text-foreground">
                                            {data.currentSession?.movementCount ?? 0}
                                        </p>
                                        <p class="prose prose-sm text-muted-foreground">حرکت</p>
                                    </div>
                                    <div class="flex flex-col items-center justify-center">
                                        <p class="prose text-foreground">{data.sessions.length}</p>
                                        <p class="prose prose-sm text-muted-foreground">جلسه</p>
                                    </div>
                                </div>
                            </div>
                        </section>
                    {/if}
                    <section class="p-4 flex flex-col gap-4">
                        <h2 class="prose prose-lg text-foreground font-medium">جلسات این برنامه</h2>
                        <div class="flex flex-col gap-2">
                            <svelte:boundary>
                                {@const planSessions = await getPlanSessionsFn({
                                    planId: data.plan.id,
                                })}
                                {#each planSessions.sessions as session, i (session.id)}
                                    <div
                                        in:fly={{
                                            y: 12,
                                            duration: 250,
                                            delay: Math.min(i * 40, 240),
                                        }}
                                    >
                                        <SessionCard
                                            isCurrent={session.id === planSessions.currentSessionId}
                                            inProgress={session.id === planSessions.currentSessionId &&
                                                session.startDate !== null}
                                            {session}
                                        />
                                    </div>
                                {/each}
                                {#snippet pending()}
                                    <Skeleton class="w-full h-30" />
                                    <Skeleton class="w-full h-30" />
                                    <Skeleton class="w-full h-30" />
                                {/snippet}
                                {#snippet failed()}
                                    <p class="prose text-foreground">خطایی پیش آمد</p>
                                {/snippet}
                            </svelte:boundary>
                        </div>
                    </section>
                {:else}
                    <div class="p-4">
                        <p class="prose prose-sm text-foreground text-center">برنامه تمرینی نداری</p>
                    </div>
                {/if}
            </TabsContent>
            <TabsContent value="diet">
                {#if data.dietPlan}
                    <section class="p-4 flex flex-col gap-4" aria-label="برنامه غذایی">
                        <div class="flex flex-col">
                            <p class="prose prose-sm text-muted-foreground leading-none">برنامه رژیمی</p>
                            <h2 class="prose prose-2xl text-foreground font-bold">
                                {data.dietPlan.title}
                            </h2>
                            {#if data.dietPlan.description}
                                <p class="prose prose-sm text-muted-foreground">
                                    {data.dietPlan.description}
                                </p>
                            {/if}
                            <p class="prose prose-sm text-muted-foreground">
                                مدت برنامه: {data.dietPlan.duration} هفته
                            </p>
                        </div>
                        <svelte:boundary>
                            {@const meals = await getPlanMealsFn({ planId: data.dietPlan.id })}
                            <PlanMeals {meals} />
                            {#snippet pending()}
                                <div class="flex flex-col gap-2" aria-busy="true">
                                    <Skeleton class="w-full h-14 rounded-lg" />
                                    <Skeleton class="w-full h-14 rounded-lg" />
                                    <Skeleton class="w-full h-14 rounded-lg" />
                                </div>
                            {/snippet}
                            {#snippet failed()}
                                <p class="prose text-foreground">خطایی پیش آمد</p>
                            {/snippet}
                        </svelte:boundary>
                    </section>
                {:else}
                    <div class="p-4 flex flex-col gap-4">
                        <p class="prose prose-sm text-foreground text-center">برنامه غذایی نداری</p>
                        <Button href="/request-plan" size="lg">درخواست برنامه غذایی</Button>
                    </div>
                {/if}
            </TabsContent>
        </Tabs>
        {#if data.coach && (data.plan || data.dietPlan)}
            <section class="p-4">
                <CoachCard coach={data.coach} />
            </section>
        {/if}
    {/if}
{/snippet}

{#if data.history.length > 0}
    <Tabs bind:value={activeMainTab} class="flex flex-col flex-1">
        <div class="px-4">
            <TabsList variant="contained">
                <TabsTrigger value="current">برنامه فعلی</TabsTrigger>
                <TabsTrigger value="history">تاریخچه برنامه‌ها</TabsTrigger>
            </TabsList>
        </div>
        <TabsContent value="current" class="flex flex-col">
            {@render currentContent()}
        </TabsContent>
        <TabsContent value="history">
            <div class="p-4">
                <PlanHistory history={data.history} />
            </div>
        </TabsContent>
    </Tabs>
{:else}
    {@render currentContent()}
{/if}
<BottomNavbar />
