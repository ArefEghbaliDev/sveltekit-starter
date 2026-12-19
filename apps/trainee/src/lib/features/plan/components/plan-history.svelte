<script lang="ts">
    import { ChevronLeftIcon, Dumbbell01Icon, Restaurant01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Skeleton } from "@fitness/ui";
    import { fly } from "svelte/transition";
    import { getPlanMealsFn, getPlanSessionsFn } from "../data.remote.ts";
    import type { PlanHistoryItem } from "../types.ts";
    import PlanMeals from "./plan-meals.svelte";
    import SessionCard from "./session-card.svelte";

    type Props = {
        history: PlanHistoryItem[];
    };

    let { history }: Props = $props();

    let selectedId = $state<string | null>(null);

    const workoutHistory = $derived(history.filter((item) => item.type === "workout"));
    const dietHistory = $derived(history.filter((item) => item.type === "diet"));

    const dateFormatter = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" });

    function statusLabel(item: PlanHistoryItem): string | null {
        if (item.endedReason) return "پایان یافته با قطع ارتباط";
        if (item.completedAt) return "تکمیل شده";
        return null;
    }
</script>

{#snippet historyItem(item: PlanHistoryItem, index: number)}
    {@const status = statusLabel(item)}
    <div
        class="rounded-lg bg-card border border-border shadow-2xs"
        in:fly={{ y: 12, duration: 250, delay: Math.min(index * 40, 240) }}
    >
        <button
            type="button"
            class="w-full rounded-lg p-3 flex items-center justify-start gap-3 text-right transition-transform duration-150 active:translate-y-px active:scale-[0.99]"
            aria-expanded={selectedId === item.id}
            aria-label={`مشاهده برنامه ${item.title}`}
            onclick={() => (selectedId = selectedId === item.id ? null : item.id)}
        >
            <span class="rounded-lg w-12 h-12 bg-accent text-primary flex items-center justify-center shrink-0">
                <HugeiconsIcon icon={item.type === "workout" ? Dumbbell01Icon : Restaurant01Icon} size={20} />
            </span>
            <span class="flex flex-col min-w-0 flex-1">
                <span class="prose prose-sm text-foreground font-medium truncate">
                    {item.title}
                </span>
                <span class="prose prose-sm text-muted-foreground truncate">
                    {item.coachName} · {dateFormatter.format(new Date(item.createdAt))}
                    {#if item.type === "workout" && item.totalSessions > 0}
                        · {item.reachedSessions} از {item.totalSessions} جلسه
                    {/if}
                    {#if status}· {status}{/if}
                </span>
            </span>
            <HugeiconsIcon
                icon={ChevronLeftIcon}
                size={20}
                class="text-foreground shrink-0 transition-transform duration-200 {selectedId === item.id
                    ? 'rotate-[-90deg]'
                    : ''}"
            />
        </button>
        {#if selectedId === item.id}
            <div class="px-3 pb-3">
                <svelte:boundary>
                    {#if item.type === "workout"}
                        {@const result = await getPlanSessionsFn({ planId: item.id })}
                        {#if result.sessions.length === 0}
                            <p class="prose prose-sm text-muted-foreground">جلسه‌ای در این برنامه ثبت نشده است.</p>
                        {:else}
                            <div class="flex flex-col gap-2">
                                {#each result.sessions as session (session.id)}
                                    <SessionCard isCurrent={false} {session} />
                                {/each}
                            </div>
                        {/if}
                    {:else}
                        {@const meals = await getPlanMealsFn({ planId: item.id })}
                        <PlanMeals {meals} />
                    {/if}
                    {#snippet pending()}
                        <div class="flex flex-col gap-2" aria-busy="true">
                            <Skeleton class="w-full h-14 rounded-lg" />
                            <Skeleton class="w-full h-14 rounded-lg" />
                        </div>
                    {/snippet}
                    {#snippet failed()}
                        <p class="prose prose-sm text-destructive" role="alert">خطایی پیش آمد</p>
                    {/snippet}
                </svelte:boundary>
            </div>
        {/if}
    </div>
{/snippet}

<div class="flex flex-col gap-6">
    {#if workoutHistory.length > 0}
        <section aria-label="برنامه‌های تمرینی" class="flex flex-col gap-2">
            <h2 class="prose prose-sm text-muted-foreground font-medium">برنامه‌های تمرینی</h2>
            {#each workoutHistory as item, i (item.id)}
                {@render historyItem(item, i)}
            {/each}
        </section>
    {/if}
    {#if dietHistory.length > 0}
        <section aria-label="برنامه‌های غذایی" class="flex flex-col gap-2">
            <h2 class="prose prose-sm text-muted-foreground font-medium">برنامه‌های غذایی</h2>
            {#each dietHistory as item, i (item.id)}
                {@render historyItem(item, i)}
            {/each}
        </section>
    {/if}
</div>
