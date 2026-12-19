<script lang="ts">
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import Search from "#lib/features/trainee/components/search.svelte";
    import TraineeCard from "#lib/features/trainee/components/trainee-card.svelte";
    import { getTraineesFn } from "#lib/features/trainee/data.remote.ts";
    import { UsersRoundIcon } from "@hugeicons/core-free-icons";
    import { Skeleton } from "@fitness/ui";
    import { fly } from "svelte/transition";

    const traineesP = getTraineesFn();

    let query = $state("");
    const filtered = $derived.by(() => {
        if (!traineesP.current) return [];
        const q = query.trim().toLowerCase();
        if (!q) return traineesP.current;
        const planTitle = (t: (typeof traineesP.current)[number]) => t.currentPlan?.title.toLowerCase() ?? "";
        return traineesP.current.filter(
            (t) => t.name.toLowerCase().includes(q) || t.city.toLowerCase().includes(q) || planTitle(t).includes(q),
        );
    });
</script>

<Search bind:value={query} />
{#if traineesP.error}
    <EmptyState icon={UsersRoundIcon} title="خطا در بارگذاری ورزشکارها" description="دوباره تلاش کن" />
{:else if !traineesP.current}
    <div class="flex flex-col gap-2">
        <Skeleton class="w-full h-18 rounded-lg" />
        <Skeleton class="w-full h-18 rounded-lg" />
        <Skeleton class="w-full h-18 rounded-lg" />
        <Skeleton class="w-full h-18 rounded-lg" />
    </div>
{:else if filtered.length > 0}
    <div class="flex flex-col gap-2">
        {#each filtered as trainee, i (trainee.id)}
            <div in:fly={{ y: 12, duration: 250, delay: Math.min(i * 40, 240) }}>
                <TraineeCard {trainee} />
            </div>
        {/each}
    </div>
{:else if query.trim()}
    <EmptyState icon={UsersRoundIcon} title="ورزشکاری پیدا نشد" description="نام دیگری را جستجو کن" />
{:else}
    <EmptyState
        icon={UsersRoundIcon}
        title="هنوز ورزشکاری نداری"
        description="ورزشکارها پس از ثبت‌نام در اپلیکیشن همراه مربی ظاهر می‌شوند"
    />
{/if}
