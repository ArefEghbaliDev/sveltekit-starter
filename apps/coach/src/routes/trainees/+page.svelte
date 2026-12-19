<script lang="ts">
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import Header from "#lib/components/shared/header.svelte";
    import TraineesList from "#lib/features/trainee/components/trainees-list.svelte";
    import PendingRequests from "#lib/features/trainee/components/pending-requests.svelte";
    import { Tabs, TabsList, TabsTrigger } from "@fitness/ui";

    let activeTab = $state<"all" | "pending">("all");
</script>

<svelte:head>
    <title>ورزشکارها | GymLab</title>
</svelte:head>

<main class="pb-28">
    <Header />
    <div class="p-4 flex flex-col gap-4">
        <div class="flex items-center justify-between">
            <h2 class="prose prose-2xl text-foreground font-bold">ورزشکارها</h2>
        </div>
        <Tabs bind:value={activeTab} class="w-full">
            <TabsList variant="contained">
                <TabsTrigger value="all">همه</TabsTrigger>
                <TabsTrigger value="pending">درخواست‌ها</TabsTrigger>
            </TabsList>
        </Tabs>
        {#if activeTab === "all"}
            <TraineesList />
        {:else}
            <PendingRequests />
        {/if}
    </div>
</main>
<BottomNavbar />
