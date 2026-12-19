<script lang="ts">
    import type { SignupInput } from "@fitness/schema";
    import { Button, Field, FieldError, FieldGroup, FieldLabel, FieldSet, Input } from "@fitness/ui";
    import { resendEmailSignupOtp, resendSignupOtp, verifyEmailSignupOtp, verifySignupOtp } from "../../routes/remote";

    type VerifyRemoteForm = typeof verifySignupOtp | typeof verifyEmailSignupOtp;

    let {
        formData,
        method,
        goBack,
    }: {
        formData: SignupInput & { email: string };
        method: "phone" | "email";
        goBack: () => void;
    } = $props();

    let cooldown = $state(60 * 5);

    const maskedPhone = $derived(`${formData.phone_number.slice(0, 4)}***${formData.phone_number.slice(-4)}`);

    $effect(() => {
        if (cooldown <= 0) return;
        const interval = setInterval(() => {
            cooldown -= 1;
            if (cooldown <= 0) clearInterval(interval);
        }, 1000);
        return () => clearInterval(interval);
    });

    function formIssues(everything: readonly { message: string; path: Array<string | number> }[] | undefined) {
        return (everything ?? []).filter((issue) => issue.path.length === 0);
    }
</script>

{#snippet codeField(remote: VerifyRemoteForm)}
    <Field data-invalid={!!remote.fields.code.issues()}>
        <FieldLabel for="signup_otp_code" required={true}>کد تأیید</FieldLabel>
        <Input
            {...remote.fields.code.as("text")}
            id="signup_otp_code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength={6}
            pattern="[0-9]*"
            class="text-center text-lg tracking-[0.5em]"
            aria-invalid={!!remote.fields.code.issues()}
        />
        {#each remote.fields.code.issues() as issue (issue)}
            <FieldError>{issue.message}</FieldError>
        {/each}
    </Field>
{/snippet}

{#snippet sharedHidden(remote: VerifyRemoteForm)}
    <input aria-hidden="true" {...remote.fields.first_name.as("hidden", formData.first_name)} />
    <input aria-hidden="true" {...remote.fields.last_name.as("hidden", formData.last_name)} />
    <input aria-hidden="true" {...remote.fields.password.as("hidden", formData.password)} />
    <input aria-hidden="true" {...remote.fields.gender.as("hidden", formData.gender)} />
    <input aria-hidden="true" {...remote.fields.province.as("hidden", formData.province)} />
    <input aria-hidden="true" {...remote.fields.city.as("hidden", formData.city)} />
    <input aria-hidden="true" {...remote.fields.user_type.as("hidden", formData.user_type)} />
{/snippet}

<div class="relative z-20 flex-1 pb-4 flex flex-col">
    <div class="flex flex-col gap-2 mt-auto">
        <h2 class="prose prose-2xl font-bold text-foreground">کد تأیید را وارد کن</h2>
        <p class="prose prose-sm text-foreground">
            کد ۶ رقمی به
            {#if method === "email"}
                ایمیل
                <span class="font-medium" dir="ltr">{formData.email}</span>
            {:else}
                شماره
                <span class="font-medium" dir="ltr">{maskedPhone}</span>
            {/if}
            ارسال شد. کد را وارد کن تا حسابت ساخته بشه.
        </p>
    </div>
    {#if method === "phone"}
        <form class="flex flex-col gap-4 mt-6" {...verifySignupOtp}>
            <FieldSet>
                <FieldGroup class="gap-2">
                    {@render codeField(verifySignupOtp)}
                    {@render sharedHidden(verifySignupOtp)}
                    <input aria-hidden="true" {...verifySignupOtp.fields.phone_number.as("hidden", formData.phone_number)} />
                    {#each formIssues(verifySignupOtp.fields.allIssues()) as issue (issue)}
                        <p class="text-destructive text-sm" role="alert" aria-live="polite">
                            {issue.message}
                        </p>
                    {/each}
                </FieldGroup>
            </FieldSet>
            <Button type="submit" size="lg" disabled={!!verifySignupOtp.pending}>تأیید و ساخت حساب</Button>
        </form>
    {:else}
        <form class="flex flex-col gap-4 mt-6" {...verifyEmailSignupOtp}>
            <FieldSet>
                <FieldGroup class="gap-2">
                    {@render codeField(verifyEmailSignupOtp)}
                    {@render sharedHidden(verifyEmailSignupOtp)}
                    <input aria-hidden="true" {...verifyEmailSignupOtp.fields.email.as("hidden", formData.email)} />
                    {#each formIssues(verifyEmailSignupOtp.fields.allIssues()) as issue (issue)}
                        <p class="text-destructive text-sm" role="alert" aria-live="polite">
                            {issue.message}
                        </p>
                    {/each}
                </FieldGroup>
            </FieldSet>
            <Button type="submit" size="lg" disabled={!!verifyEmailSignupOtp.pending}>تأیید و ساخت حساب</Button>
        </form>
    {/if}
    <div class="flex flex-col gap-2 mt-auto">
        {#if method === "phone"}
            <form
                {...resendSignupOtp.enhance(async (form) => {
                    if (await form.submit()) cooldown = 60;
                })}
            >
                <input aria-hidden="true" {...resendSignupOtp.fields.phone_number.as("hidden", formData.phone_number)} />
                <Button
                    type="submit"
                    size="lg"
                    variant="ghost"
                    class="w-full"
                    disabled={cooldown > 0 || !!resendSignupOtp.pending}
                >
                    {cooldown > 0 ? `ارسال مجدد در ${cooldown.toLocaleString("fa-IR")} ثانیه` : "ارسال مجدد کد"}
                </Button>
                {#each formIssues(resendSignupOtp.fields.allIssues()) as issue (issue)}
                    <p class="text-destructive text-sm" role="alert" aria-live="polite">
                        {issue.message}
                    </p>
                {/each}
            </form>
        {:else}
            <form
                {...resendEmailSignupOtp.enhance(async (form) => {
                    if (await form.submit()) cooldown = 60;
                })}
            >
                <input aria-hidden="true" {...resendEmailSignupOtp.fields.email.as("hidden", formData.email)} />
                <Button
                    type="submit"
                    size="lg"
                    variant="ghost"
                    class="w-full"
                    disabled={cooldown > 0 || !!resendEmailSignupOtp.pending}
                >
                    {cooldown > 0 ? `ارسال مجدد در ${cooldown.toLocaleString("fa-IR")} ثانیه` : "ارسال مجدد کد"}
                </Button>
                {#each formIssues(resendEmailSignupOtp.fields.allIssues()) as issue (issue)}
                    <p class="text-destructive text-sm" role="alert" aria-live="polite">
                        {issue.message}
                    </p>
                {/each}
            </form>
        {/if}
        <Button type="button" size="lg" variant="ghost" onclick={goBack}>بازگشت</Button>
    </div>
</div>
