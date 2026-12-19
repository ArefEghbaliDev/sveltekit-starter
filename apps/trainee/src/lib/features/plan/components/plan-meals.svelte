<script lang="ts">
    import type { PlanMeal } from "@fitness/schema";
    import { SvelteMap } from "svelte/reactivity";

    type Props = {
        meals: PlanMeal[];
    };

    let { meals }: Props = $props();

    // Persian week starting Saturday: dayOfWeek 1 = شنبه ... 7 = جمعه
    const DAY_NAMES = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

    const mealDays = $derived.by(() => {
        const groups = new SvelteMap<number, PlanMeal[]>();
        for (const meal of meals) {
            groups.set(meal.dayOfWeek, [...(groups.get(meal.dayOfWeek) ?? []), meal]);
        }
        return [...groups.entries()].map(([day, dayMeals]) => ({ day, meals: dayMeals }));
    });
</script>

{#if meals.length === 0}
    <p class="prose prose-sm text-muted-foreground">وعده‌ای در این برنامه ثبت نشده است.</p>
{:else}
    <div class="flex flex-col gap-4">
        {#each mealDays as { day, meals: dayMeals } (day)}
            <section class="flex flex-col gap-2" aria-label={DAY_NAMES[day - 1] ?? undefined}>
                <h4 class="prose prose-sm text-muted-foreground font-medium">
                    {DAY_NAMES[day - 1] ?? "—"}
                </h4>
                <div class="flex flex-col gap-2">
                    {#each dayMeals as meal (meal.id)}
                        <div class="rounded-lg bg-secondary border border-border p-3">
                            <div class="flex items-center justify-between gap-2">
                                <p class="prose prose-sm text-foreground font-medium truncate">
                                    {meal.name}
                                </p>
                                {#if meal.calories !== null}
                                    <p class="prose prose-xs text-muted-foreground shrink-0">
                                        {meal.calories} کالری
                                    </p>
                                {/if}
                            </div>
                            {#if meal.description}
                                <p class="prose prose-sm text-muted-foreground mt-1">
                                    {meal.description}
                                </p>
                            {/if}
                        </div>
                    {/each}
                </div>
            </section>
        {/each}
    </div>
{/if}
