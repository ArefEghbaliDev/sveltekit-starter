<script lang="ts">
    import { Cancel01Icon, PlusIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Button, FieldError, Input, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from "@fitness/ui";

    import { untrack } from "svelte";

    import { createPlan, updatePlan } from "../../data.remote.ts";
    import { DAY_NAMES } from "../../utils";

    type MealRow = {
        key: string;
        dayOfWeek: number;
        name: string;
        description: string;
        calories: number | undefined;
    };

    type Props = {
        fields: typeof createPlan.fields.meals | typeof updatePlan.fields.meals;
        initialMeals?: {
            dayOfWeek: number;
            name: string;
            description: string;
            calories: number | undefined;
        }[];
    };

    let { fields, initialMeals }: Props = $props();

    // initialMeals only seeds the editor once, at mount.
    let rows = $state<MealRow[]>(untrack(() => initialMeals?.map((meal) => ({ key: crypto.randomUUID(), ...meal })) ?? []));
    let activeDay = $state("1");

    function rowsOfDay(day: number) {
        return rows.map((row, index) => ({ row, index })).filter(({ row }) => row.dayOfWeek === day);
    }

    function addMeal(day: number) {
        rows = [
            ...rows,
            {
                key: crypto.randomUUID(),
                dayOfWeek: day,
                name: "",
                description: "",
                calories: undefined,
            },
        ];
    }

    function removeMeal(key: string) {
        rows = rows.filter((row) => row.key !== key);
    }
</script>

<Tabs class="w-full" value={activeDay} onValueChange={(v) => (activeDay = v)}>
    <TabsList variant="line" class="w-full justify-start overflow-x-auto">
        {#each DAY_NAMES as dayName, dayIndex (dayIndex)}
            {@const count = rowsOfDay(dayIndex + 1).length}
            <TabsTrigger value={String(dayIndex + 1)}>
                {dayName}
                {#if count}
                    <span class="text-primary">{`(${count})`}</span>
                {/if}
            </TabsTrigger>
        {/each}
    </TabsList>

    {#each DAY_NAMES as dayName, dayIndex (dayIndex)}
        <TabsContent value={String(dayIndex + 1)} class="mt-3 flex flex-col gap-2">
            {#each rowsOfDay(dayIndex + 1) as { row, index } (row.key)}
                {@const nameField = fields[index].name.as("text")}
                {@const descriptionField = fields[index].description.as("text")}
                {@const caloriesField = fields[index].calories.as("number")}
                <div class="rounded-lg bg-card border border-border p-3 flex flex-col gap-2">
                    <input aria-hidden="true" {...fields[index].dayOfWeek.as("hidden", row.dayOfWeek)} />
                    <div class="flex items-center justify-between gap-2">
                        <Input
                            name={nameField.name}
                            bind:value={row.name}
                            aria-invalid={!!fields[index].name.issues()}
                            placeholder="نام وعده؛ مثلاً نهار"
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="حذف وعده"
                            onclick={() => removeMeal(row.key)}
                        >
                            <HugeiconsIcon icon={Cancel01Icon} size={16} class="text-destructive" />
                        </Button>
                    </div>
                    <FieldError errors={fields[index].name.issues()} />
                    <Textarea
                        name={descriptionField.name}
                        bind:value={row.description}
                        aria-invalid={!!fields[index].description.issues()}
                        placeholder="مثلاً ۲۰۰ گرم ران مرغ + ۲۰۰ گرم برنج + سالاد"
                    />
                    <FieldError errors={fields[index].description.issues()} />
                    <div class="flex flex-col gap-1">
                        <div class="flex items-center gap-2">
                            <label class="prose prose-sm text-muted-foreground w-20" for={`cal-${row.key}`}>کالری</label>
                            <Input
                                id={`cal-${row.key}`}
                                name={caloriesField.name}
                                type="number"
                                class="h-9 w-20 text-center"
                                bind:value={row.calories}
                                aria-invalid={!!fields[index].calories.issues()}
                            />
                        </div>
                        <FieldError errors={fields[index].calories.issues()} />
                    </div>
                </div>
            {:else}
                <p class="prose prose-sm text-muted-foreground text-center py-2">
                    برای {dayName} وعده‌ای ثبت نشده
                </p>
            {/each}
            <Button type="button" variant="outline" size="sm" onclick={() => addMeal(dayIndex + 1)}>
                <HugeiconsIcon icon={PlusIcon} size={20} strokeWidth={20} />
                افزودن وعده
            </Button>
        </TabsContent>
    {/each}
</Tabs>
