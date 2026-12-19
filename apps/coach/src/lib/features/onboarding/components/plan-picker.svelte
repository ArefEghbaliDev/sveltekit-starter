<script lang="ts">
    import { Badge, RadioGroup, RadioGroupItem } from "@fitness/ui";
    import { cn } from "cn";

    import { planDurationMeta, type PlanDuration } from "../types.ts";
    import { formatPrice } from "../utils.ts";

    type Plan = { id: string; duration: PlanDuration; price: number };

    let { plans, selectedPlanId = $bindable() }: { plans: Plan[]; selectedPlanId: string | null } = $props();
</script>

{#if plans.length === 0}
    <div class="rounded-lg border border-dashed border-border bg-secondary/40 p-6 flex flex-col items-center gap-1 text-center">
        <p class="prose text-foreground font-medium">هنوز پلنی برای انتخاب وجود ندارد</p>
        <p class="prose prose-sm text-muted-foreground">لطفاً بعداً دوباره سر بزن یا با پشتیبانی تماس بگیر.</p>
    </div>
{:else}
    <RadioGroup
        value={selectedPlanId ?? ""}
        onValueChange={(value) => (selectedPlanId = value || null)}
        class="mt-1"
        aria-label="انتخاب پلن اشتراک"
    >
        <div class="flex flex-col gap-3">
            {#each plans as plan (plan.id)}
                <label
                    for={`plan-${plan.id}`}
                    class={cn(
                        "rounded-xl border border-border bg-card p-4 flex items-start gap-3 shadow-2xs cursor-pointer transition-colors",
                        {
                            "border-primary bg-primary/5 ring-2 ring-primary/15": selectedPlanId === plan.id,
                        },
                    )}
                >
                    <RadioGroupItem value={plan.id} id={`plan-${plan.id}`} class="mt-1" />
                    <span class="flex flex-col gap-1 flex-1 min-w-0">
                        <span class="flex items-center justify-between gap-2">
                            <span class="prose text-foreground font-medium">
                                {planDurationMeta[plan.duration].title}
                            </span>
                            {#if plan.duration === "trial"}
                                <Badge variant="primary">رایگان</Badge>
                            {:else}
                                <span class="prose prose-sm text-foreground font-medium whitespace-nowrap">
                                    {formatPrice(plan.price)}
                                </span>
                            {/if}
                        </span>
                        <span class="prose prose-sm text-muted-foreground leading-5">
                            {planDurationMeta[plan.duration].hint}
                        </span>
                    </span>
                </label>
            {/each}
        </div>
    </RadioGroup>
{/if}
