<script lang="ts">
    import { Calendar04Icon, UsersRoundIcon } from "@hugeicons/core-free-icons";
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import Header from "#lib/components/shared/header.svelte";
    import { Skeleton } from "@fitness/ui";
    import { PlanRequests, RecentPlans, StatCard } from "#lib/features/home/index.ts";
    import { ProgressOverview } from "#lib/features/trainee/index.ts";
    import { getOverviewStats } from "#lib/features/home/data.remote.ts";

    const overviewStatsP = getOverviewStats();
</script>

<svelte:head>
    <title>خانه | GymLab</title>
</svelte:head>

<main class="pb-28 flex flex-col gap-4">
    <Header />
    <section class="p-4">
        <div class="rounded-xl bg-primary p-5 flex flex-col gap-4 relative overflow-clip">
            <div class="w-40 h-40 rounded-full bg-transparent border-20 border-secondary/15 absolute -left-15 -top-15"></div>
            <div class="w-20 h-20 rounded-full bg-transparent border-10 border-secondary/15 absolute -left-10 -bottom-10"></div>
            <p class="prose prose-sm text-primary-foreground">پایبندی به برنامه</p>
            <h2 class="text-[38px] font-bold text-primary-foreground leading-12">ورزشکارهای بهتری بساز</h2>
            <div class="flex items-start justify-between gap-4">
                {#if overviewStatsP.error}
                    <p class="prose prose-sm text-primary-foreground">—</p>
                {:else if overviewStatsP.loading}
                    <Skeleton class="h-4 w-40 bg-secondary/30" />
                    <Skeleton class="h-8 w-12 bg-secondary/30" />
                {:else}
                    <p class="prose prose-sm text-primary-foreground">
                        {overviewStatsP.current!.adherence.total > 0
                            ? `${overviewStatsP.current!.adherence.followed} از ${overviewStatsP.current!.adherence.total} ورزشکار طبق برنامه پیش رفتن`
                            : "هنوز ورزشکاری با برنامه فعال نداری"}
                    </p>
                    <div class="flex flex-col gap-2">
                        <p class="prose prose-2xl font-bold text-primary-foreground leading-none">
                            {overviewStatsP.current!.adherence.percent}%
                        </p>
                        <p class="prose prose-sm text-primary-foreground leading-none">پایبندی</p>
                    </div>
                {/if}
            </div>
        </div>
    </section>
    <div class="p-4 pb-0">
        <div class="grid grid-cols-2 gap-2">
            {#if overviewStatsP.error}
                <div></div>
            {:else if overviewStatsP.loading}
                <Skeleton class="w-full aspect-square" />
                <Skeleton class="w-full aspect-square" />
            {:else}
                <StatCard
                    icon={UsersRoundIcon}
                    label="ورزشکار"
                    value={overviewStatsP.current!.traineeCount}
                    trend={overviewStatsP.current!.traineeTrend}
                />
                <StatCard
                    icon={Calendar04Icon}
                    label="برنامه"
                    value={overviewStatsP.current!.plansCount}
                    trend={overviewStatsP.current!.planTrend}
                />
            {/if}
        </div>
    </div>
    <PlanRequests />
    <ProgressOverview />
    <RecentPlans />
</main>
<BottomNavbar />
