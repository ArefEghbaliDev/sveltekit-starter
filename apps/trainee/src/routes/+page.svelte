<script lang="ts">
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import Header from "#lib/components/shared/header.svelte";
    import { ActivityOverview, CompletedPlanOverview, NoPlanOverview, TodayWorkout } from "#lib/features/home/index.ts";
    import type { PageProps } from "./$types";

    const { data, form }: PageProps = $props();
    const errorMessage = $derived((form as { message?: string } | null)?.message);
</script>

<svelte:head>
    <title>خانه | GymLab</title>
</svelte:head>

<main class="p-4 flex flex-col gap-6">
    <Header />
    {#if data.state === "active"}
        <ActivityOverview plan={data.plan} activity={data.activity} />
        <TodayWorkout session={data.session} />
    {:else if data.state === "finished"}
        <CompletedPlanOverview plan={data.plan} {errorMessage} />
    {:else}
        <NoPlanOverview />
    {/if}
    <BottomNavbar />
</main>
