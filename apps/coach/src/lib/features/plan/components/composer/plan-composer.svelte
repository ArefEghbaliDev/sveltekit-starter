<script lang="ts">
    import { page } from "$app/state";
    import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { tick } from "svelte";
    import { Button } from "@fitness/ui";

    import { getTraineesFn } from "#lib/features/trainee/data.remote.ts";
    import { createPlan, getPlanRequestFn, getTraineeActivePlanTypesFn } from "../../data.remote.ts";
    import { planComposeSchema, type PlanType } from "@fitness/schema";
    import TraineeStep from "./trainee-step.svelte";
    import InfoStep from "./info-step.svelte";
    import BuildStep from "./build-step.svelte";
    import { goto } from "$app/navigation";
    import Steps from "./steps.svelte";
    import NotificationBell from "#lib/features/notifications/components/notification-bell.svelte";

    // A keyed instance is reference-counted: it is dropped when this page unmounts,
    // so revisiting the page starts with fresh values instead of the cached form state.
    const planForm = createPlan.for("plan-composer").preflight(planComposeSchema);

    const type = $derived(planForm.fields.plan.type.value() as PlanType | null);

    const traineeId = $derived((planForm.fields.plan.traineeId.value() as string | null | undefined) ?? null);
    const activePlanTypes = $derived(await getTraineeActivePlanTypesFn(traineeId));

    const requestId = $derived(page.url.searchParams.get("requestId"));
    const requestP = $derived(getPlanRequestFn(requestId));
    const request = $derived(requestP.current ?? null);

    const traineesP = getTraineesFn();
    const trainees = $derived(traineesP.current ?? []);

    const initialTraineeId = page.url.searchParams.get("traineeId");
    if (initialTraineeId && !planForm.fields.plan.traineeId.value()) {
        planForm.fields.plan.traineeId.set(initialTraineeId);
    }

    if (!planForm.fields.plan.type.value()) {
        planForm.fields.plan.type.set("workout");
    }

    let step = $state<"trainee" | "info" | "build">("trainee");
    let submitError = $state<string | null>(null);
    let traineeMissing = $state(false);

    const stepHeadingIds = {
        trainee: "plan-step-trainee",
        info: "plan-step-info",
        build: "plan-step-build",
    } as const;

    async function goToStep(next: "trainee" | "info" | "build") {
        step = next;
        await tick();
        document.getElementById(stepHeadingIds[next])?.focus();
    }

    function goToInfo() {
        if (step !== "trainee") return;
        if (!planForm.fields.plan.traineeId.value()) {
            traineeMissing = true;
            return;
        }
        traineeMissing = false;
        void goToStep("info");
    }

    function goBack() {
        if (step === "trainee") {
            goto("/plans");
        } else {
            void goToStep(step === "build" ? "info" : "trainee");
        }
    }

    async function goToBuild() {
        await planForm.validate({ all: true });

        const infoInvalid =
            planForm.fields.plan.type.issues() ?? planForm.fields.plan.title.issues() ?? planForm.fields.plan.duration.issues();

        if (infoInvalid) return;

        await goToStep("build");
    }

    async function handleSubmitResult(ok: boolean) {
        if (ok) return;

        const planIssues = planForm.fields.plan.allIssues() ?? [];
        if (planIssues.length) {
            traineeMissing = planIssues.some((issue) => issue.path?.includes("traineeId"));
            void goToStep(traineeMissing ? "trainee" : "info");
            return;
        }

        const sessionsIssues = planForm.fields.sessions.allIssues() ?? [];
        const mealsIssues = planForm.fields.meals.allIssues() ?? [];
        const buildIssues = [...sessionsIssues, ...mealsIssues];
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

        if (step === "info") void goToBuild();
    }
</script>

<main class="flex flex-col flex-1">
    <header class="flex items-center justify-between gap-2 py-2 px-4">
        <Button type="button" variant="outline" size="icon" aria-label="بازگشت به مرحله قبل" onclick={goBack}>
            <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
        </Button>
        <p class="prose prose-lg text-foreground font-medium">برنامه جدید</p>
        <NotificationBell />
    </header>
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
        {#if requestId}
            <input aria-hidden="true" {...planForm.fields.plan.requestId.as("hidden", requestId)} />
        {/if}
        {#if planForm.fields.plan.traineeId.value()}
            <input
                aria-hidden="true"
                {...planForm.fields.plan.traineeId.as("hidden", planForm.fields.plan.traineeId.value() as string)}
            />
        {/if}
        {#if submitError}
            <p class="prose text-destructive-foreground">{submitError}</p>
        {/if}
        <section class="flex flex-col flex-1" hidden={step !== "trainee"}>
            <TraineeStep
                {trainees}
                traineeField={planForm.fields.plan.traineeId}
                {request}
                {traineeMissing}
                onGoToInfo={goToInfo}
            />
        </section>
        <section class="flex flex-col flex-1" hidden={step !== "info"}>
            <InfoStep
                typeField={planForm.fields.plan.type}
                titleField={planForm.fields.plan.title}
                descriptionField={planForm.fields.plan.description}
                durationField={planForm.fields.plan.duration}
                {request}
                {activePlanTypes}
                onGoToBuild={goToBuild}
                onBack={goBack}
            />
        </section>
        <section class="flex flex-col flex-1" hidden={step !== "build"}>
            <BuildStep
                {type}
                {planForm}
                {trainees}
                onEdit={() => void goToStep("info")}
                onComplete={completePlan}
                {submitError}
            />
        </section>
    </form>
</main>
