<script lang="ts">
    import { goto } from "$app/navigation";
    import { CheckmarkBadge01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import {
        Button,
        Field,
        FieldDescription,
        FieldError,
        FieldLabel,
        InputGroup,
        InputGroupAddon,
        InputGroupInput,
        InputGroupText,
        Select,
        SelectContent,
        SelectItem,
        SelectTrigger,
        SelectValue,
        Textarea,
    } from "@fitness/ui";

    import { completeOnboarding } from "#lib/features/onboarding/data.remote.ts";
    import { traineeOnboardingSchema } from "@fitness/schema";
    import { experienceLabel, experienceOptions, parseMeasurement } from "#lib/features/onboarding/utils.ts";
    import { authClient } from "#lib/auth-client.ts";
    import AvatarUpload from "#lib/components/shared/avatar-upload.svelte";

    const session = authClient.useSession();

    type FormValues = {
        height: string;
        weight: string;
        experience: "beginner" | "intermediate" | "professional";
        availability: string;
        goal: string;
    };

    type FormErrors = {
        height: string;
        weight: string;
        experience: string;
        availability: string;
        goal: string;
        submit: string;
    };

    let step = $state<"measurements" | "details" | "done">("measurements");
    let form = $state<FormValues>({
        height: "",
        weight: "",
        experience: "beginner",
        availability: "",
        goal: "",
    });
    let errors = $state<FormErrors>({
        height: "",
        weight: "",
        experience: "",
        availability: "",
        goal: "",
        submit: "",
    });
    let submitting = $state(false);

    async function handleSubmit(event: SubmitEvent) {
        event.preventDefault();

        if (submitting) return;

        errors = {
            height: "",
            weight: "",
            experience: "",
            availability: "",
            goal: "",
            submit: "",
        };

        const parsed = traineeOnboardingSchema.safeParse({
            height: parseMeasurement(form.height),
            weight: parseMeasurement(form.weight),
            experience: form.experience,
            availability: form.availability,
            goal: form.goal,
        });

        if (!parsed.success) {
            for (const issue of parsed.error.issues) {
                const field = issue.path[0] as keyof FormErrors;
                if (field !== "submit" && !errors[field]) errors[field] = issue.message;
            }
            return;
        }

        submitting = true;
        try {
            await completeOnboarding(parsed.data);
            step = "done";
        } catch (err) {
            console.error("trainee onboarding failed", err);
            errors.submit = "ثبت اطلاعات ناموفق بود، دوباره تلاش کن";
        } finally {
            submitting = false;
        }
    }
</script>

<svelte:head><title>تکمیل ثبت‌نام | GymLab</title></svelte:head>

{#if step === "measurements"}
    <header class="p-4 pb-2 flex flex-col gap-2">
        <h1 class="prose prose-lg text-foreground font-bold">بدنت را بشناس</h1>
        <p class="prose prose-sm text-muted-foreground leading-5">
            قد و وزنت را وارد کن تا برنامه‌ای که برایت نوشته می‌شود دقیقاً اندازه تو باشد.
        </p>
    </header>
    <form class="flex flex-col flex-1" onsubmit={handleSubmit} novalidate>
        <div class="p-4 pt-2 flex flex-col gap-4 flex-1">
            <section class="flex flex-col items-center gap-2 pb-2" aria-labelledby="trainee-avatar-title">
                <h2 id="trainee-avatar-title" class="prose prose-sm text-muted-foreground">عکس پروفایل</h2>
                <AvatarUpload src={$session.data?.user.image} name={$session.data?.user.name ?? ""} size="lg" />
                <p class="prose prose-sm text-muted-foreground text-center leading-5">
                    یک عکس واضح از خودت انتخاب کن؛ می‌تونی بعداً هم اضافه کنی.
                </p>
            </section>
            <Field class="gap-2">
                <FieldLabel for="trainee-height" required={true}>قد</FieldLabel>
                <InputGroup>
                    <InputGroupAddon>
                        <InputGroupText>سانتی‌متر</InputGroupText>
                    </InputGroupAddon>
                    <InputGroupInput
                        id="trainee-height"
                        bind:value={form.height}
                        type="text"
                        inputmode="decimal"
                        dir="ltr"
                        placeholder="175"
                        aria-required="true"
                        aria-invalid={!!errors.height}
                        aria-describedby={errors.height ? "trainee-height-error" : "trainee-height-hint"}
                        oninput={() => (errors.height = "")}
                    />
                </InputGroup>
                {#if errors.height}
                    <FieldError id="trainee-height-error">{errors.height}</FieldError>
                {:else}
                    <FieldDescription id="trainee-height-hint">اگر بین دو عدد هستی، نزدیک‌ترین عدد را وارد کن</FieldDescription>
                {/if}
            </Field>
            <Field class="gap-2">
                <FieldLabel for="trainee-weight" required={true}>وزن</FieldLabel>
                <InputGroup>
                    <InputGroupAddon>
                        <InputGroupText>کیلوگرم</InputGroupText>
                    </InputGroupAddon>
                    <InputGroupInput
                        id="trainee-weight"
                        bind:value={form.weight}
                        type="text"
                        inputmode="decimal"
                        dir="ltr"
                        placeholder="72"
                        aria-required="true"
                        aria-invalid={!!errors.weight}
                        aria-describedby={errors.weight ? "trainee-weight-error" : "trainee-weight-hint"}
                        oninput={() => (errors.weight = "")}
                    />
                </InputGroup>
                {#if errors.weight}
                    <FieldError id="trainee-weight-error">{errors.weight}</FieldError>
                {:else}
                    <FieldDescription id="trainee-weight-hint">بدون کفش و با لباس سبک وزن کن</FieldDescription>
                {/if}
            </Field>
            <Field class="gap-2">
                <FieldLabel for="trainee-experience" required={true}>سطح تجربه</FieldLabel>
                <Select bind:value={form.experience} type="single">
                    <SelectTrigger id="trainee-experience" aria-invalid={!!errors.experience}>
                        <SelectValue placeholder="انتخاب سطح تجربه">
                            {experienceLabel(form.experience)}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {#each experienceOptions as option (option.value)}
                            <SelectItem value={option.value} label={option.label}>
                                {option.label}
                            </SelectItem>
                        {/each}
                    </SelectContent>
                </Select>
                {#if errors.experience}
                    <FieldError id="trainee-experience-error">{errors.experience}</FieldError>
                {:else}
                    <FieldDescription id="trainee-experience-hint">
                        سطح تجربه‌ات مربی را در تعیین شدت برنامه یاری می‌گیرد
                    </FieldDescription>
                {/if}
            </Field>
            <Field class="gap-2">
                <FieldLabel for="trainee-availability" required={true}>زمان دسترسی</FieldLabel>
                <InputGroup>
                    <InputGroupInput
                        id="trainee-availability"
                        bind:value={form.availability}
                        type="text"
                        placeholder="مثلاً سه روز در هفته، ۱۷ تا ۲۰"
                        aria-required="true"
                        aria-invalid={!!errors.availability}
                        aria-describedby={errors.availability ? "trainee-availability-error" : "trainee-availability-hint"}
                        oninput={() => (errors.availability = "")}
                    />
                </InputGroup>
                {#if errors.availability}
                    <FieldError id="trainee-availability-error">{errors.availability}</FieldError>
                {:else}
                    <FieldDescription id="trainee-availability-hint">
                        روزها و ساعت‌هایی که می‌تونی برای تمرین آزاد باشی
                    </FieldDescription>
                {/if}
            </Field>
            <Field class="gap-2">
                <FieldLabel for="trainee-goal" required={true}>هدف تمرینی</FieldLabel>
                <Textarea
                    id="trainee-goal"
                    bind:value={form.goal}
                    rows={3}
                    placeholder="مثلاً کاهش وزن، افزایش كتلة عضلانی، سلامت عمومی"
                    aria-required="true"
                    aria-invalid={!!errors.goal}
                    aria-describedby={errors.goal ? "trainee-goal-error" : "trainee-goal-hint"}
                    oninput={() => (errors.goal = "")}
                />
                {#if errors.goal}
                    <FieldError id="trainee-goal-error">{errors.goal}</FieldError>
                {:else}
                    <FieldDescription id="trainee-goal-hint">چه می‌خواهی از برنامه‌ی خود به دست بیاوری؟</FieldDescription>
                {/if}
            </Field>
            <div class="rounded-lg bg-secondary/40 border border-border p-3 flex items-start gap-2">
                <HugeiconsIcon icon={InformationCircleIcon} size={18} class="text-primary shrink-0 mt-0.5" />
                <p class="prose prose-sm text-muted-foreground leading-5">
                    مربی از این اعداد برای تنظیم شدت تمرین و برنامه غذایی استفاده می‌کند؛ پس دقیق واردشان کن.
                </p>
            </div>
        </div>
        <div
            class="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex flex-col gap-2"
        >
            {#if errors.submit}
                <FieldError>{errors.submit}</FieldError>
            {/if}
            <Button type="submit" class="w-full" disabled={submitting}>
                {submitting ? "در حال ذخیره…" : "ادامه"}
            </Button>
        </div>
    </form>
{:else}
    <div class="p-4 pt-12 flex flex-col items-center gap-6 flex-1 text-center">
        <span class="pop-in rounded-full w-20 h-20 bg-primary/10 text-primary flex items-center justify-center">
            <HugeiconsIcon icon={CheckmarkBadge01Icon} size={40} />
        </span>
        <div class="flex flex-col gap-2 my-auto">
            <h1 class="prose prose-lg text-foreground font-bold">ثبت‌ نامت کامل شد</h1>
            <p class="prose prose-sm text-muted-foreground leading-5">
                حالا میتونی یک مربی انتخاب کنی و درخواست برنامه غذایی و تمرینی بدی.
            </p>
        </div>
    </div>
    <div class="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur">
        <Button type="button" class="w-full" onclick={() => goto("/")}>شروع</Button>
    </div>
{/if}
