<script lang="ts">
    import { PlusIcon } from "@hugeicons/core-free-icons";
    import { fly } from "svelte/transition";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import BottomNavbar from "#lib/components/shared/bottom-navbar.svelte";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import Header from "#lib/components/shared/header.svelte";
    import { Button, Tabs, TabsList, TabsTrigger } from "@fitness/ui";

    import { PlanCard } from "#lib/features/plan/index.ts";
    import { getPlansByTypeFn } from "#lib/features/plan/data.remote.ts";

    let activeTab = $state<"all" | "workout" | "diet">("all");

    const filtered = $derived(
        await getPlansByTypeFn({
            page: 1,
            limit: 10,
            type: activeTab,
        }),
    );
</script>

<svelte:head>
    <title>برنامه‌ها | GymLab</title>
</svelte:head>

<main class="pb-28">
    <Header />
    <div class="flex items-center justify-between p-4">
        <p class="prose prose-2xl text-foreground font-bold">برنامه‌ها</p>
        <Button type="button" variant="default" size="icon-lg" href="/plans/create">
            <HugeiconsIcon icon={PlusIcon} size={20} strokeWidth={2} />
        </Button>
    </div>
    <div class="flex flex-col gap-4 p-4 pt-0">
        <Tabs bind:value={activeTab} class="w-full">
            <TabsList variant="contained">
                <TabsTrigger value="all">همه</TabsTrigger>
                <TabsTrigger value="workout">تمرینی</TabsTrigger>
                <TabsTrigger value="diet">غذایی</TabsTrigger>
            </TabsList>
        </Tabs>
        {#if filtered.data.length > 0}
            <div class="flex flex-col gap-2">
                {#each filtered.data as plan, i (plan.id)}
                    <div in:fly={{ y: 12, duration: 250, delay: Math.min(i * 40, 240) }}>
                        <PlanCard {plan} />
                    </div>
                {/each}
            </div>
        {:else}
            <EmptyState icon={PlusIcon} title="برنامه‌ای در این دسته نیست" description="برنامه‌ای بساز و به ورزشکارت اختصاص بده">
                <Button type="button" variant="link" class="mt-2" href="/plans/create">
                    <HugeiconsIcon icon={PlusIcon} size={20} strokeWidth={2} />
                    ساخت برنامه
                </Button>
            </EmptyState>
        {/if}
    </div>
</main>
<BottomNavbar />
