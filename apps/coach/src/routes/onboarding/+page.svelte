<script lang="ts">
    import { goto } from "$app/navigation";
    import { ArrowRight02Icon, CheckmarkBadge01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Button, Field, FieldDescription, FieldError, FieldLabel, Input, Progress, Separator, Textarea } from "@fitness/ui";

    import { completeOnboarding, getSubscriptionPlans } from "#lib/features/onboarding/data.remote.ts";
    import PlanPicker from "#lib/features/onboarding/components/plan-picker.svelte";
    import { coachOnboardingSchema, planDurationMeta } from "#lib/features/onboarding/types.ts";
    import { planPriceLabel } from "#lib/features/onboarding/utils.ts";
    import { authClient } from "#lib/auth-client.ts";
    import AvatarUpload from "#lib/components/shared/avatar-upload.svelte";

    const session = authClient.useSession();

    const MIN_DESCRIPTION_LENGTH = 20;
    const MAX_DESCRIPTION_LENGTH = 1000;

    let step = $state<1 | 2 | 3>(1);
    let description = $state("");
    let telegramUsername = $state("");
    let whatsappPhone = $state("");
    let selectedPlanId = $state<string | null>(null);
    let descriptionError = $state("");
    let telegramError = $state("");
    let whatsappError = $state("");
    let submitError = $state("");
    let submitting = $state(false);

    const plans = $derived(await getSubscriptionPlans());
    const trimmedDescription = $derived(description.trim());
    const normalizedTelegram = $derived(coachOnboardingSchema.shape.telegramUsername.safeParse(telegramUsername).data ?? null);
    const normalizedWhatsapp = $derived(coachOnboardingSchema.shape.whatsappPhone.safeParse(whatsappPhone).data ?? null);
    const selectedPlan = $derived(plans.find((plan) => plan.id === selectedPlanId) ?? null);

    // Prefer the free trial plan, but still work if it is not available
    const defaultPlanId = $derived(plans.find((plan) => plan.duration === "trial")?.id ?? plans[0]?.id ?? null);

    // Plans arrive asynchronously, so the default is applied once they resolve.
    // Writing state here is intentional and only runs while nothing is selected.
    $effect(() => {
        if (selectedPlanId === null && defaultPlanId !== null) {
            selectedPlanId = defaultPlanId;
        }
    });

    function goBack() {
        submitError = "";
        if (step === 3) step = 2;
        else if (step === 2) step = 1;
    }

    async function handleSubmit(event: SubmitEvent) {
        event.preventDefault();
        submitError = "";

        if (step === 1) {
            const parsed = coachOnboardingSchema.shape.description.safeParse(description);
            descriptionError = parsed.success ? "" : parsed.error.issues[0].message;
            const parsedTelegram = coachOnboardingSchema.shape.telegramUsername.safeParse(telegramUsername);
            telegramError = parsedTelegram.success ? "" : parsedTelegram.error.issues[0].message;
            const parsedWhatsapp = coachOnboardingSchema.shape.whatsappPhone.safeParse(whatsappPhone);
            whatsappError = parsedWhatsapp.success ? "" : parsedWhatsapp.error.issues[0].message;
            if (parsed.success && parsedTelegram.success && parsedWhatsapp.success) step = 2;
            return;
        }

        if (step === 2) {
            if (selectedPlanId) step = 3;
            return;
        }

        if (!selectedPlanId || submitting) return;

        const parsed = coachOnboardingSchema.safeParse({
            description: trimmedDescription,
            subscriptionId: selectedPlanId,
            telegramUsername,
            whatsappPhone,
        });

        if (!parsed.success) {
            for (const issue of parsed.error.issues) {
                if (issue.path[0] === "description") descriptionError ||= issue.message;
                else if (issue.path[0] === "telegramUsername") telegramError ||= issue.message;
                else if (issue.path[0] === "whatsappPhone") whatsappError ||= issue.message;
                else submitError ||= issue.message;
            }
            if (telegramError || whatsappError) step = 1;
            return;
        }

        submitting = true;
        try {
            await completeOnboarding(parsed.data);
            await goto("/");
        } catch (err) {
            console.error("coach onboarding failed", err);
            submitError = "تکمیل ثبت‌نام ناموفق بود، دوباره تلاش کنید";
        } finally {
            submitting = false;
        }
    }
</script>

<svelte:head><title>تکمیل ثبت‌نام | GymLab</title></svelte:head>

<main class="flex flex-col flex-1 lg:max-w-lg lg:mx-auto lg:w-lg h-dvh">
    <header class="p-4 pb-3 flex flex-col gap-3">
        <div class="flex items-center justify-between">
            {#if step > 1}
                <Button type="button" variant="outline" size="icon" aria-label="بازگشت به مرحله قبل" onclick={goBack}>
                    <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
                </Button>
            {:else}
                <span class="w-10" aria-hidden="true"></span>
            {/if}
            <p class="prose prose-sm text-muted-foreground">
                مرحله {step.toLocaleString("fa-IR")} از ۳
            </p>
            <span class="w-10" aria-hidden="true"></span>
        </div>
        <Progress value={(step / 3) * 100} class="h-1.5" aria-label="پیشرفت ثبت‌نام" />
    </header>
    <form class="flex flex-col flex-1" onsubmit={handleSubmit}>
        <div class="p-4 pt-0 flex flex-col gap-4 flex-1">
            {#if step === 1}
                <section class="flex flex-col gap-2" aria-labelledby="onboarding-step-1-title">
                    <h1 id="onboarding-step-1-title" class="prose prose-lg text-foreground font-bold">
                        خودت را به ورزشکارها معرفی کن
                    </h1>
                    <p class="prose prose-sm text-muted-foreground leading-5">
                        این متن روی پروفایل مربی نمایش داده می‌شود؛ پس چیزی بنویس که به ورزشکارها کمک کند به تو اعتماد کنند.
                    </p>
                </section>
                <section class="flex flex-col items-center gap-2 pb-2" aria-labelledby="coach-avatar-title">
                    <h2 id="coach-avatar-title" class="prose prose-sm text-muted-foreground">عکس پروفایل</h2>
                    <AvatarUpload src={$session.data?.user.image} name={$session.data?.user.name ?? ""} size="lg" />
                    <p class="prose prose-sm text-muted-foreground text-center leading-5">
                        ورزشکارها با این عکس تو را می‌شناسند؛ می‌تونی بعداً هم اضافه کنی.
                    </p>
                </section>
                <Field class="gap-2">
                    <FieldLabel for="coach-description" required={true}>درباره خودت</FieldLabel>
                    <Textarea
                        id="coach-description"
                        bind:value={description}
                        maxlength={MAX_DESCRIPTION_LENGTH}
                        class="min-h-40 resize-none"
                        placeholder="مثلاً: مربی بدنسازی با ۵ سال تجربه در طراحی برنامه‌های چربی‌سوزی و عضله‌سازی..."
                        aria-required="true"
                        aria-invalid={!!descriptionError}
                        aria-describedby={descriptionError ? "coach-description-error" : "coach-description-hint"}
                        oninput={() => (descriptionError = "")}
                    />
                    <div class="flex items-center justify-between gap-3">
                        {#if descriptionError}
                            <FieldError id="coach-description-error" class="flex-1">
                                {descriptionError}
                            </FieldError>
                        {:else}
                            <FieldDescription id="coach-description-hint" class="flex-1">
                                حداقل {MIN_DESCRIPTION_LENGTH.toLocaleString("fa-IR")} کاراکتر
                            </FieldDescription>
                        {/if}
                        <span class="prose prose-sm text-muted-foreground shrink-0">
                            {description.length.toLocaleString("fa-IR")} از
                            {MAX_DESCRIPTION_LENGTH.toLocaleString("fa-IR")}
                        </span>
                    </div>
                </Field>
                <section class="flex flex-col gap-3" aria-labelledby="coach-socials-title">
                    <h2 id="coach-socials-title" class="prose prose-sm text-muted-foreground">راه‌های ارتباطی (اختیاری)</h2>
                    <Field class="gap-2">
                        <FieldLabel for="coach-telegram">آیدی تلگرام</FieldLabel>
                        <Input
                            id="coach-telegram"
                            bind:value={telegramUsername}
                            dir="ltr"
                            placeholder="@username"
                            autocapitalize="none"
                            autocomplete="off"
                            spellcheck={false}
                            aria-invalid={!!telegramError}
                            aria-describedby={telegramError ? "coach-telegram-error" : "coach-telegram-hint"}
                            oninput={() => (telegramError = "")}
                        />
                        {#if telegramError}
                            <FieldError id="coach-telegram-error">{telegramError}</FieldError>
                        {:else}
                            <FieldDescription id="coach-telegram-hint">فقط حرف، عدد و _؛ بین ۵ تا ۳۲ کاراکتر</FieldDescription>
                        {/if}
                    </Field>
                    <Field class="gap-2">
                        <FieldLabel for="coach-whatsapp">شماره واتساپ</FieldLabel>
                        <Input
                            id="coach-whatsapp"
                            bind:value={whatsappPhone}
                            dir="ltr"
                            inputmode="tel"
                            placeholder="+989123456789"
                            autocomplete="off"
                            aria-invalid={!!whatsappError}
                            aria-describedby={whatsappError ? "coach-whatsapp-error" : "coach-whatsapp-hint"}
                            oninput={() => (whatsappError = "")}
                        />
                        {#if whatsappError}
                            <FieldError id="coach-whatsapp-error">{whatsappError}</FieldError>
                        {:else}
                            <FieldDescription id="coach-whatsapp-hint">
                                شماره موبایل با کد کشور، مثل +989123456789
                            </FieldDescription>
                        {/if}
                    </Field>
                </section>
                <div class="rounded-lg bg-secondary/40 border border-border p-3 flex items-start gap-2">
                    <HugeiconsIcon icon={InformationCircleIcon} size={18} class="text-primary shrink-0 mt-0.5" />
                    <p class="prose prose-sm text-muted-foreground leading-5">
                        ورزشکارها بر اساس همین توضیحات تصمیم می‌گیرند با تو تمرین کنند. صادق و مشخص باش.
                    </p>
                </div>
            {:else if step === 2}
                <section class="flex flex-col gap-2" aria-labelledby="onboarding-step-2-title">
                    <h1 id="onboarding-step-2-title" class="prose prose-lg text-foreground font-bold">پلنت را انتخاب کن</h1>
                    <p class="prose prose-sm text-muted-foreground leading-5">
                        با پلن رایگان شروع کن یا از همین اول یک اشتراک بلندمدت بگیر.
                    </p>
                </section>
                <PlanPicker {plans} bind:selectedPlanId />
            {:else}
                <section class="flex flex-col items-center text-center gap-2 pt-4" aria-labelledby="onboarding-step-3-title">
                    <span class="rounded-full w-20 h-20 bg-primary/10 text-primary flex items-center justify-center">
                        <HugeiconsIcon icon={CheckmarkBadge01Icon} size={40} />
                    </span>
                    <h1 id="onboarding-step-3-title" class="prose prose-lg text-foreground font-bold">همه چیز آماده است</h1>
                    <p class="prose prose-sm text-muted-foreground leading-5">
                        ثبت‌نام تو تکمیل شد. از همین حالا می‌توانی درخواست ورزشکارها را بپذیری و برنامه تمرینی و غذایی بنویسی.
                    </p>
                </section>
                <div class="rounded-xl bg-card border border-border p-4 flex flex-col gap-3 shadow-2xs">
                    <div class="flex items-center justify-between gap-2">
                        <span class="prose prose-sm text-muted-foreground">پلن انتخابی</span>
                        <span class="prose prose-sm text-foreground font-medium">
                            {selectedPlan ? planDurationMeta[selectedPlan.duration].title : "—"}
                        </span>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                        <span class="prose prose-sm text-muted-foreground">هزینه</span>
                        <span class="prose prose-sm text-foreground font-medium">
                            {selectedPlan ? planPriceLabel(selectedPlan) : "—"}
                        </span>
                    </div>
                    <Separator />
                    <div class="flex flex-col gap-1">
                        <span class="prose prose-sm text-muted-foreground">درباره تو</span>
                        <p class="prose prose-sm text-foreground leading-6 whitespace-pre-line">
                            {trimmedDescription}
                        </p>
                    </div>
                    {#if normalizedTelegram}
                        <Separator />
                        <div class="flex items-center justify-between gap-2">
                            <span class="prose prose-sm text-muted-foreground">تلگرام</span>
                            <span class="prose prose-sm text-foreground font-medium" dir="ltr">
                                @{normalizedTelegram}
                            </span>
                        </div>
                    {/if}
                    {#if normalizedWhatsapp}
                        <div class="flex items-center justify-between gap-2">
                            <span class="prose prose-sm text-muted-foreground">واتساپ</span>
                            <span class="prose prose-sm text-foreground font-medium" dir="ltr">
                                +{normalizedWhatsapp}
                            </span>
                        </div>
                    {/if}
                </div>
            {/if}
        </div>
        <div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex flex-col gap-2">
            {#if submitError}
                <FieldError>{submitError}</FieldError>
            {/if}
            <Button type="submit" class="w-full" disabled={submitting || (step === 2 && !selectedPlanId)}>
                {#if step === 3}
                    {submitting ? "در حال تکمیل…" : "تکمیل ثبت‌نام"}
                {:else}
                    ادامه
                {/if}
            </Button>
        </div>
    </form>
</main>
