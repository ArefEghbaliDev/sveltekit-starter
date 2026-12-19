<script lang="ts">
    import { goto } from "$app/navigation";
    import {
        ArrowRight02Icon,
        Dumbbell01Icon,
        InformationCircleIcon,
        PencilEdit02Icon,
        Restaurant01Icon,
    } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { tick } from "svelte";
    import {
        Avatar,
        AvatarFallback,
        AvatarImage,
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
        Skeleton,
        Textarea,
    } from "@fitness/ui";
    import { planUpdateSchema } from "@fitness/schema";

    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import NotificationBell from "#lib/features/notifications/components/notification-bell.svelte";
    import { getPlanDetailFn, updatePlan } from "../../data.remote.ts";
    import { isPlanEditable } from "../../utils.ts";
    import BuildStepHeader from "./step-header.svelte";
    import DietEditor from "./diet-editor.svelte";
    import Steps from "./steps.svelte";
    import WorkoutEditor from "./workout-editor.svelte";

    type Props = {
        planId: string;
    };

    let { planId }: Props = $props();

    const planDetailP = $derived(getPlanDetailFn(planId));
    const detail = $derived(planDetailP.current);

    const planForm = updatePlan.for("plan-editor").preflight(planUpdateSchema);

    let step = $state<"info" | "build">("info");
    let submitError = $state<string | null>(null);
    let seeded = false;

    const editable = $derived(detail ? isPlanEditable(detail) : false);
    const type = $derived(detail?.plan.type ?? null);

    const initialSessions = $derived(
        detail?.sessions.map((session) => ({
            name: session.name,
            notes: session.notes ?? "",
            movements: session.movements.map((movement) => ({
                movementId: movement.movementId,
                name: movement.name,
                sets: movement.sets,
                reps: movement.reps,
                description: movement.description ?? "",
                isSuperset: movement.supersetGroup !== null && movement.supersetGroup !== undefined,
                supersetGroup: movement.supersetGroup ?? undefined,
            })),
        })),
    );

    const initialMeals = $derived(
        detail?.meals.map((meal) => ({
            dayOfWeek: meal.dayOfWeek,
            name: meal.name,
            description: meal.description ?? "",
            calories: meal.calories ?? undefined,
        })),
    );

    // Seed the form fields once the detail arrives; the editors below are
    // seeded from the same detail via their initial* props when they mount.
    $effect(() => {
        if (!detail || seeded) return;
        planForm.fields.plan.title.set(detail.plan.title);
        planForm.fields.plan.description.set(detail.plan.description ?? "");
        planForm.fields.plan.duration.set(detail.plan.duration);
        seeded = true;
    });

    async function goToStep(next: "info" | "build") {
        step = next;
        await tick();
        document.getElementById(next === "info" ? "plan-step-info" : "plan-step-build")?.focus();
    }

    function goBack() {
        if (step === "build") {
            void goToStep("info");
        } else {
            goto(`/plans/${planId}`);
        }
    }

    async function goToBuild() {
        await planForm.validate({ all: true });

        const infoInvalid = planForm.fields.plan.title.issues() ?? planForm.fields.plan.duration.issues();

        if (infoInvalid) return;

        await goToStep("build");
    }

    async function handleSubmitResult(ok: boolean) {
        if (ok) return;

        const planIdIssues = planForm.fields.planId.issues() ?? [];
        if (planIdIssues.length) {
            submitError = planIdIssues[0]?.message ?? "این برنامه قابل ویرایش نیست";
            return;
        }

        const planIssues = planForm.fields.plan.allIssues() ?? [];
        if (planIssues.length) {
            void goToStep("info");
            return;
        }

        const buildIssues = [...(planForm.fields.sessions.allIssues() ?? []), ...(planForm.fields.meals.allIssues() ?? [])];
        if (buildIssues.length) {
            submitError = buildIssues[0]?.message ?? "برنامه نامعتبر است";
        }
        void goToStep("build");
    }

    async function completePlan() {
        submitError = null;
        const ok = await planForm.submit();
        await handleSubmitResult(ok);
    }

    function handleFormKeydown(event: KeyboardEvent) {
        if (event.key !== "Enter") return;
        if (step === "build") return;
        if (event.target instanceof HTMLTextAreaElement) return;

        event.preventDefault();
        void goToBuild();
    }

    function avatarFallback(name: string) {
        return (
            name
                .trim()
                .split(" ")
                .map((w) => w[0])
                .filter(Boolean)
                .slice(0, 2)
                .join(" ") || "ش"
        );
    }
</script>

<main class="flex flex-col flex-1">
    <header class="flex items-center justify-between gap-2 py-2 px-4">
        <Button type="button" variant="outline" size="icon" aria-label="بازگشت" onclick={() => goto(`/plans/${planId}`)}>
            <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
        </Button>
        <p class="prose prose-lg text-foreground font-medium">ویرایش برنامه</p>
        <NotificationBell />
    </header>
    {#if planDetailP.error}
        <div class="p-4 pt-10">
            <EmptyState
                icon={InformationCircleIcon}
                title="برنامه پیدا نشد"
                description="برنامه‌ای که دنبالش بودی وجود ندارد یا به تو تعلق ندارد"
            />
        </div>
    {:else if !detail}
        <div class="flex flex-col gap-3 p-4 pt-0">
            <Skeleton class="w-full h-14 rounded-lg" />
            <Skeleton class="w-full h-16 rounded-lg" />
            <Skeleton class="w-full h-14 rounded-lg" />
            <Skeleton class="w-full h-14 rounded-lg" />
        </div>
    {:else if !editable}
        <div class="p-4 pt-10">
            <EmptyState
                icon={PencilEdit02Icon}
                title={detail.plan.completedAt || detail.plan.endedReason
                    ? "این برنامه به پایان رسیده است"
                    : "این برنامه شروع شده است"}
                description="این برنامه دیگر قابل ویرایش نیست"
            >
                <Button href={`/plans/${planId}`} class="mt-3">بازگشت به برنامه</Button>
            </EmptyState>
        </div>
    {:else}
        <Steps current={step} />
        <form
            class="flex flex-col gap-4 flex-1"
            {...planForm.enhance(async (submittedForm) => {
                submitError = null;

                try {
                    const ok = await submittedForm.submit();
                    await handleSubmitResult(ok);
                } catch {
                    submitError = "ذخیره برنامه ناموفق بود، دوباره تلاش کنید";
                }
            })}
            onkeydown={handleFormKeydown}
        >
            <input aria-hidden="true" {...planForm.fields.planId.as("hidden", planId)} />
            {#if submitError}
                <p class="prose text-destructive-foreground">{submitError}</p>
            {/if}
            <section class="flex flex-col flex-1" hidden={step !== "info"}>
                <BuildStepHeader title="جزئیات برنامه" description="ورزشکار این اطلاعات رو توی برنامه‌ش میبینه" step="02" />
                <div class="flex flex-col gap-3 flex-1">
                    <div class="px-4">
                        <div
                            class="rounded-lg border border-primary/40 bg-primary/5 px-4 h-14 flex items-center gap-2"
                            aria-label="نوع برنامه قابل تغییر نیست"
                        >
                            <HugeiconsIcon
                                icon={type === "workout" ? Dumbbell01Icon : Restaurant01Icon}
                                size={22}
                                class="text-muted-foreground"
                            />
                            <p class="prose text-foreground">
                                {type === "workout" ? "تمرینی" : "غذایی"}
                            </p>
                        </div>
                    </div>
                    <FieldGroup class="flex-1 px-4">
                        <Field data-invalid={!!planForm.fields.plan.title.issues()}>
                            <div id="plan-step-info" tabindex="-1" class="sr-only"></div>
                            <FieldLabel required={true}>عنوان برنامه</FieldLabel>
                            <Input {...planForm.fields.plan.title.as("text")} placeholder="کات ۸ هفته‌ای" autocomplete="off" />
                            <FieldError errors={planForm.fields.plan.title.issues()} />
                        </Field>
                        <Field data-invalid={!!planForm.fields.plan.duration.issues()}>
                            <FieldLabel required={true}>مدت برنامه</FieldLabel>
                            <InputGroup class="pr-4">
                                <InputGroupAddon align="inline-end">
                                    <InputGroupText>هفته</InputGroupText>
                                </InputGroupAddon>
                                <InputGroupInput {...planForm.fields.plan.duration.as("number")} placeholder="۸" />
                            </InputGroup>
                            <FieldError errors={planForm.fields.plan.duration.issues()} />
                        </Field>
                        <Field>
                            <FieldLabel>توضیحات</FieldLabel>
                            <Textarea
                                {...planForm.fields.plan.description.as("text")}
                                placeholder="توضیح کلی برنامه برای ورزشکار"
                                class="min-h-30"
                            />
                            <FieldError errors={planForm.fields.plan.description.issues()} />
                        </Field>
                    </FieldGroup>
                    <div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex gap-2">
                        <Button type="button" variant="outline" onclick={goBack}>بازگشت</Button>
                        <Button type="button" class="flex-1" onclick={goToBuild}>ادامه</Button>
                    </div>
                </div>
            </section>
            <section class="flex flex-col flex-1" hidden={step !== "build"}>
                <BuildStepHeader
                    title={type === "workout" ? "جلسه ها رو بساز." : "وعده ها رو بساز."}
                    description={type === "workout"
                        ? "حرکت ها رو اضافه کن و جزئیات رو توضیج بده."
                        : "وعده‌ها و کالری هر وعده رو اصلاح کن."}
                    step="03"
                />
                <div id="plan-step-build" tabindex="-1" class="sr-only"></div>
                <div class="p-4">
                    <div class="rounded-md bg-secondary border p-2 flex items-center justify-between">
                        <div class="flex items-center justify-start gap-2">
                            <Avatar class="h-10 w-10">
                                <AvatarImage src={detail.trainee.image ?? undefined} />
                                <AvatarFallback>{avatarFallback(detail.trainee.name)}</AvatarFallback>
                            </Avatar>
                            <div class="flex flex-col">
                                <p class="prose prose-sm text-foreground">
                                    {planForm.fields.plan.title.value() ?? detail.plan.title}
                                </p>
                                <p class="prose prose-sm text-muted-foreground">
                                    {detail.trainee.name} .
                                    {planForm.fields.plan.duration.value() ?? detail.plan.duration}
                                    هفته
                                </p>
                            </div>
                        </div>
                        <Button type="button" variant="ghost" size="xs" onclick={() => void goToStep("info")}>ویرایش</Button>
                    </div>
                </div>
                <div class="flex flex-col gap-2 p-4">
                    {#if type === "workout"}
                        <div class="flex flex-col gap-2">
                            {#if planForm.submitted}
                                <FieldError errors={planForm.fields.sessions.issues()} />
                            {/if}
                            <WorkoutEditor fields={planForm.fields.sessions} submitted={planForm.submitted} {initialSessions} />
                        </div>
                    {:else if type === "diet"}
                        <div class="flex flex-col gap-2">
                            <p class="prose prose-lg font-medium text-foreground">وعده‌های هفته</p>
                            <p class="prose prose-sm text-muted-foreground leading-5">
                                برای هر روز وعده‌ها و کالری تقریبی هرکدام را ثبت کن.
                            </p>
                            {#if planForm.submitted}
                                <FieldError errors={planForm.fields.meals.issues()} />
                            {/if}
                            <DietEditor fields={planForm.fields.meals} {initialMeals} />
                        </div>
                    {/if}
                </div>
                {#if submitError}
                    <p class="prose text-destructive-foreground p-4">{submitError}</p>
                {/if}
                <div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex gap-2">
                    <Button type="button" variant="outline" onclick={goBack}>بازگشت</Button>
                    <Button
                        type="submit"
                        class="flex-1"
                        disabled={planForm.pending > 0}
                        onclick={(event) => {
                            event.preventDefault();
                            void completePlan();
                        }}
                    >
                        {planForm.pending > 0 ? "در حال ذخیره…" : "ذخیره تغییرات"}
                    </Button>
                </div>
            </section>
        </form>
    {/if}
</main>
