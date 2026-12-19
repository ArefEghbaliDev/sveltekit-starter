<script lang="ts">
    import { Avatar, AvatarFallback, AvatarImage, Button, FieldError } from "@fitness/ui";
    import DietEditor from "./diet-editor.svelte";
    import WorkoutEditor from "./workout-editor.svelte";
    import type { PlanCompose, PlanType, TraineeListItem } from "@fitness/schema";
    import StepHeader from "./step-header.svelte";
    import type { RemoteForm } from "$app/server";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { ArrowRight02Icon } from "@hugeicons/core-free-icons";

    type Props = {
        type: PlanType | null;
        planForm: RemoteForm<PlanCompose, void>;
        trainees: TraineeListItem[];
        onEdit?: () => void;
        onComplete: () => void;
        submitError: string | null;
    };

    let { type, planForm, trainees, onEdit, onComplete, submitError }: Props = $props();

    let selectedTrainee = $derived(trainees.find((prev) => prev.id === planForm.fields.plan.traineeId.value()));
</script>

<StepHeader title="جلسه ها رو بساز." description="حرکت ها رو اضافه کن و جزئیات رو توضیج بده." step="03" />
{#if selectedTrainee}
    <div class="p-4">
        <div class="rounded-md bg-secondary border p-2 flex items-center justify-between">
            <div class="flex items-center justify-start gap-2">
                <Avatar class="h-10 w-10">
                    <AvatarImage src={selectedTrainee.image} alt={selectedTrainee.name} />
                    <AvatarFallback>{selectedTrainee.name.slice(0, 2)}</AvatarFallback>
                </Avatar>
                <div class="flex flex-col">
                    <p class="prose prose-sm text-foreground">
                        {planForm.fields.plan.title.value()}
                    </p>
                    <p class="prose prose-sm text-muted-foreground">
                        {selectedTrainee.name} . {planForm.fields.plan.duration.value()} هفته
                    </p>
                </div>
            </div>
            <Button type="button" variant="ghost" size="xs" onclick={onEdit}>ویرایش</Button>
        </div>
    </div>
{/if}
<div class="flex flex-col gap-2 p-4">
    <div class="flex items-center justify-between">
        <p class="prose prose-sm text-accent-foreground">
            {`0 جلسه . 0 حرکت`}
        </p>
        <p class="prose prose-sm text-muted-foreground">برنامه هفتگی</p>
    </div>
    {#if type === "workout"}
        <div class="flex flex-col gap-2">
            {#if planForm.submitted}
                <FieldError errors={planForm.fields.sessions.issues()} />
            {/if}
            <WorkoutEditor fields={planForm.fields.sessions} submitted={planForm.submitted} />
        </div>
    {:else if type === "diet"}
        <div class="flex flex-col gap-2">
            <p class="prose prose-lg font-medium text-foreground">وعده‌های هفته</p>
            <p class="prose prose-sm text-muted-foreground leading-5">برای هر روز وعده‌ها و کالری تقریبی هرکدام را ثبت کن.</p>
            {#if planForm.submitted}
                <FieldError errors={planForm.fields.meals.issues()} />
            {/if}
            <DietEditor fields={planForm.fields.meals} />
        </div>
    {/if}
</div>
{#if submitError}
    <p class="prose text-destructive-foreground p-4">{submitError}</p>
{/if}
<div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex gap-2">
    <Button type="button" variant="outline" onclick={onEdit}>
        <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
        بازگشت
    </Button>
    <Button
        type="submit"
        class="flex-1"
        disabled={planForm.pending > 0}
        onclick={(event) => {
            event.preventDefault();
            onComplete();
        }}
    >
        {planForm.pending > 0 ? "در حال ذخیره…" : "تکمیل برنامه"}
    </Button>
</div>
