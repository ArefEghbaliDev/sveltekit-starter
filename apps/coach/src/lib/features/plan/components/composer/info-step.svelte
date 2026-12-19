<script lang="ts">
    import RequestCard from "./request-card.svelte";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import {
        Apple01Icon,
        ArrowRight02Icon,
        CheckIcon,
        ChevronLeftIcon,
        Dumbbell01Icon,
        Restaurant01Icon,
    } from "@hugeicons/core-free-icons";
    import {
        Button,
        Field,
        FieldError,
        FieldGroup,
        FieldLabel,
        Input,
        InputGroup,
        InputGroupAddon,
        InputGroupInput,
        InputGroupText,
        Textarea,
    } from "@fitness/ui";
    import { createPlan } from "../../data.remote.ts";
    import type { PlanRequestDetail } from "@fitness/schema";
    import type { PlanType } from "@fitness/schema";
    import StepHeader from "./step-header.svelte";

    type Props = {
        typeField: typeof createPlan.fields.plan.type;
        titleField: typeof createPlan.fields.plan.title;
        descriptionField: typeof createPlan.fields.plan.description;
        durationField: typeof createPlan.fields.plan.duration;
        request: PlanRequestDetail | null;
        activePlanTypes: PlanType[];
        onGoToBuild: () => void;
        onBack: () => void;
    };

    let { typeField, titleField, descriptionField, durationField, request, activePlanTypes, onGoToBuild, onBack }: Props =
        $props();

    const type = $derived(typeField.value() as PlanType | null);

    const hasActivePlanOfType = $derived(type !== null && activePlanTypes.includes(type));

    const typeOptions = [
        {
            id: "workout" as const,
            label: "تمرینی",
            icon: Dumbbell01Icon,
        },
        {
            id: "diet" as const,
            label: "غذایی",
            icon: Apple01Icon,
        },
    ];
</script>

<StepHeader
    title="یک هدف انتخاب کن."
    description="یک مسیر مشخص برای برنامه تعیین کن. ورزشکار این اطلاعات رو توی برنامه ش میبینه"
    step="02"
/>
<div class="flex flex-col gap-3 flex-1">
    <RequestCard {request} />
    <div class="grid grid-cols-2 gap-3 p-4">
        {#each typeOptions as option (option.id)}
            <label
                class="rounded-md h-14 px-4 bg-card border border-border flex items-center gap-2 text-center active:translate-y-px has-checked:border-primary has-checked:bg-primary/5 has-checked:[&_svg]:text-primary"
            >
                <input class="sr-only" {...typeField.as("radio", option.id, type === option.id)} />
                <HugeiconsIcon icon={option.icon} size={22} class="text-muted-foreground" />
                <p class="prose prose-sm text-foreground">{option.label}</p>
                {#if type === option.id}
                    <HugeiconsIcon icon={CheckIcon} size={18} class="text-primary mr-auto" />
                {/if}
            </label>
        {/each}
    </div>
    {#if hasActivePlanOfType}
        <p
            class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 mx-4 prose prose-sm text-destructive"
            role="status"
        >
            این ورزشکار برای این نوع برنامه یک برنامه فعال دارد. مطمئن شوید که می‌خواهید برنامه جدیدی بسازید.
        </p>
    {/if}
    <FieldGroup class="flex-1 px-4">
        <Field data-invalid={!!titleField.issues()}>
            <FieldLabel required={true}>عنوان برنامه</FieldLabel>
            <Input {...titleField.as("text")} placeholder="کات ۸ هفته‌ای" autocomplete="off" />
            <FieldError errors={titleField.issues()} />
        </Field>
        <Field data-invalid={!!durationField.issues()}>
            <FieldLabel required={true}>مدت برنامه</FieldLabel>
            <InputGroup class="pr-4">
                <InputGroupAddon align="inline-end">
                    <InputGroupText>هفته</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput {...durationField.as("number")} placeholder="۸" />
            </InputGroup>
            <FieldError errors={durationField.issues()} />
        </Field>
        <Field>
            <FieldLabel>توضیحات</FieldLabel>
            <Textarea {...descriptionField.as("text")} placeholder="توضیح کلی برنامه برای ورزشکار" class="min-h-30" />
            <FieldError errors={descriptionField.issues()} />
        </Field>
    </FieldGroup>
    <div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex gap-2">
        <Button type="button" variant="outline" onclick={onBack}>
            <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
            بازگشت
        </Button>
        <Button type="button" class="flex-1" onclick={onGoToBuild}>
            ادامه
            <HugeiconsIcon icon={ChevronLeftIcon} size={20} />
        </Button>
    </div>
</div>
