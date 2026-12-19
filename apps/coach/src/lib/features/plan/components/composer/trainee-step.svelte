<script lang="ts">
    import RequestCard from "./request-card.svelte";
    import {
        Avatar,
        AvatarFallback,
        AvatarImage,
        Badge,
        Button,
        Drawer,
        DrawerContent,
        DrawerHeader,
        DrawerTitle,
        DrawerTrigger,
        InputGroup,
        InputGroupAddon,
        InputGroupInput,
        Item,
        ItemContent,
        ItemDescription,
        ItemMedia,
        ItemTitle,
        Separator,
    } from "@fitness/ui";
    import { Field, FieldError, FieldLabel } from "@fitness/ui";
    import { createPlan } from "../../data.remote.ts";
    import type { PlanRequestDetail } from "@fitness/schema";
    import type { TraineeListItem } from "@fitness/schema";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import {
        CheckIcon,
        ChevronDownIcon,
        ChevronLeftIcon,
        ListXIcon,
        Search01Icon,
        UserRemove01Icon,
    } from "@hugeicons/core-free-icons";
    import StepHeader from "./step-header.svelte";
    import { cn } from "cn";
    import { getExperienceLabel } from "../../utils.ts";
    import EmptyState from "../../../../components/shared/empty-state.svelte";

    type Props = {
        trainees: TraineeListItem[];
        traineeField: typeof createPlan.fields.plan.traineeId;
        request: PlanRequestDetail | null;
        traineeMissing: boolean;
        onGoToInfo: () => void;
    };

    let { trainees, traineeField, request, traineeMissing, onGoToInfo }: Props = $props();

    let open = $state<boolean>(false);

    const selectedTrainee = $derived(trainees.find((prev) => prev.id === (traineeField.value() as string)));

    let traineeSearch = $state<string>("");

    let traineesList = $derived(trainees.filter((prev) => prev.name.includes(traineeSearch)));

    $effect(() => {
        if (selectedTrainee) {
            open = false;
        }
    });
</script>

{#snippet SelectedTrainee(trainee: TraineeListItem | null)}
    {#if trainee}
        <div class="rounded-lg flex flex-col gap-4 border border-border-accent trainee-card">
            <div class="p-4 flex flex-col gap-4">
                <div class="flex items-center justify-start gap-2">
                    <Avatar class="w-12 h-12">
                        <AvatarImage src={trainee.image} alt={trainee.name} />
                        <AvatarFallback>{trainee.name.slice(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div class="flex flex-col">
                        <p class="prose text-foreground">{trainee.name}</p>
                        <span class="prose prose-sm text-muted-foreground">ورزشکار تو</span>
                    </div>
                </div>
                <div class="flex flex-col">
                    <h5 class="prose prose-sm text-muted-foreground font-bold">هدف از تمرین</h5>
                    <p class="prose text-foreground">{trainee.onboardingInfo.goal}</p>
                </div>
            </div>
            <Separator data-horizontal />
            <div class="grid grid-cols-2 p-4">
                <div class="flex flex-col">
                    <p class="prose prose-sm text-muted-foreground">تجربه</p>
                    <p class="prose text-foreground">
                        {getExperienceLabel(trainee.onboardingInfo.experience)}
                    </p>
                </div>
                <div class="flex flex-col">
                    <p class="prose prose-sm text-muted-foreground">برنامه حضور</p>
                    <p class="prose text-foreground">{trainee.onboardingInfo.availability}</p>
                </div>
            </div>
        </div>
    {:else}
        <div class="rounded-lg flex flex-col items-center justify-center p-8 gap-4 border trainee-card">
            <div class="flex items-center justify-center -space-x-1">
                <span
                    class="w-12 h-12 rounded-full flex items-center justify-center prose prose-sm text-primary bg-accent border-2 border-secondary"
                >
                    م ع
                </span>
                <span
                    class="w-12 h-12 rounded-full flex items-center justify-center prose prose-sm text-red-300 bg-accent transform-3d -translate-y-3 border-2 border-secondary"
                >
                    ع ا
                </span>
                <span
                    class="w-12 h-12 rounded-full flex items-center justify-center prose prose-sm text-blue-300 bg-accent border-2 border-secondary"
                >
                    ن ج
                </span>
            </div>
            <h4 class="prose text-foreground font-medium">یک برنامه با یک شخص در ذهن</h4>
            <p class="prose prose-sm text-muted-foreground text-center">
                از بالا یک ورزشکار انتخاب کن، و برای شروعش یک برنامه بساز
            </p>
            <Badge variant="outline">{trainees.length} ورزشکار داری</Badge>
        </div>
    {/if}
{/snippet}

<StepHeader
    title="برنامه برای کیه؟"
    description="مربیگری عالی با فرد شروع میشه. یک ورزشکار انتخاب کن تا یک برنامه فقط برای اون بنویسی"
    step="01"
/>
<div class="flex flex-col gap-3 px-4 pb-8 flex-1">
    <RequestCard {request} />
    <Field data-invalid={traineeMissing || !!traineeField.issues()}>
        <FieldLabel required={true}>ورزشکار</FieldLabel>
        <Drawer bind:open>
            <DrawerTrigger
                class={cn({
                    "text-foreground": !!selectedTrainee,
                })}
            >
                {selectedTrainee ? selectedTrainee.name : "انتخاب ورزشکار"}
                <HugeiconsIcon icon={ChevronDownIcon} size={20} />
            </DrawerTrigger>
            <DrawerContent class="min-h-[90dvh] max-h-[90dvh] h-[90dvh]">
                <DrawerHeader>
                    <DrawerTitle>انتخاب ورزشکار</DrawerTitle>
                </DrawerHeader>
                <div class="px-4">
                    <InputGroup>
                        <InputGroupAddon>
                            <HugeiconsIcon icon={Search01Icon} size={18} class="text-primary" />
                        </InputGroupAddon>
                        <InputGroupInput
                            type="search"
                            placeholder="جستجوی شهر ..."
                            aria-label="جستجوی شهر"
                            bind:value={traineeSearch}
                        />
                    </InputGroup>
                </div>
                <div class="p-4 flex flex-col flex-1 overflow-y-auto min-h-0 shrink-0">
                    {#if trainees.length === 0}
                        <EmptyState title="هنوز ورزشکاری نداری" icon={ListXIcon} />
                    {:else if traineesList.length === 0}
                        <EmptyState title="ورزشکاری با این اسم پیدا نشد!" icon={UserRemove01Icon} />
                    {:else}
                        {#each traineesList as trainee (trainee.id)}
                            <Item
                                as="button"
                                type="button"
                                aria-pressed={selectedTrainee?.id === trainee.id}
                                onclick={() => traineeField.set(trainee.id)}
                            >
                                {#if selectedTrainee && selectedTrainee.id === trainee.id}
                                    <ItemMedia>
                                        <HugeiconsIcon icon={CheckIcon} size={20} class="text-foreground" />
                                    </ItemMedia>
                                {/if}
                                <ItemMedia>
                                    <Avatar class="w-12 h-12">
                                        <AvatarImage src={trainee.image} alt={trainee.name} />
                                        <AvatarFallback>{trainee.name.slice(0, 2)}</AvatarFallback>
                                    </Avatar>
                                </ItemMedia>
                                <ItemContent>
                                    <ItemTitle>{trainee.name}</ItemTitle>
                                    <ItemDescription>{`${trainee.province} . ${trainee.city}`}</ItemDescription>
                                </ItemContent>
                            </Item>
                        {/each}
                    {/if}
                </div>
            </DrawerContent>
        </Drawer>
        <FieldError errors={traineeMissing ? [{ message: "ورزشکار را انتخاب کنید" }] : traineeField.issues()} />
    </Field>
    {@render SelectedTrainee(selectedTrainee ? selectedTrainee : null)}
    <Button type="button" class="w-full mt-auto" onclick={onGoToInfo}>
        ادامه
        <HugeiconsIcon icon={ChevronLeftIcon} size={20} />
    </Button>
</div>

<style>
    .trainee-card {
        background: radial-gradient(ellipse at 50% 0%, #c7f65b06, transparent 80%), #151813;
    }
</style>
