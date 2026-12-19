<script lang="ts">
    import {
        Button,
        Field,
        FieldError,
        FieldGroup,
        FieldLabel,
        FieldSet,
        Input,
        InputGroup,
        InputGroupAddon,
        InputGroupButton,
        InputGroupInput,
        Tabs,
        TabsList,
        TabsTrigger,
    } from "@fitness/ui";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { EyeClosedIcon, EyeIcon } from "@hugeicons/core-free-icons";
    import { fly } from "svelte/transition";
    import {
        requestEmailPasswordResetOtp,
        requestPasswordResetOtp,
        resendEmailPasswordResetOtp,
        resendPasswordResetOtp,
        resetPassword,
        resetPasswordWithEmail,
        verifyEmailPasswordResetOtp,
        verifyPasswordResetOtp,
    } from "../../routes/remote";

    let { goBack }: { goBack: () => void } = $props();

    let method: "phone" | "email" = $state("phone");

    let formData = $state({
        phone_number: "",
        email: "",
        password: "",
    });
    let step = $state<"identifier" | "otp" | "password" | "done">("identifier");
    let resetToken = $state("");
    let show_password = $state(false);
    let cooldown = $state(0);
    let cooldownTimer: ReturnType<typeof setInterval> | undefined;

    const maskedPhone = $derived(`${formData.phone_number.slice(0, 4)}***${formData.phone_number.slice(-4)}`);

    function startCooldown() {
        cooldown = 60;
        clearInterval(cooldownTimer);
        cooldownTimer = setInterval(() => {
            cooldown -= 1;
            if (cooldown <= 0) clearInterval(cooldownTimer);
        }, 1000);
    }

    function formIssues(everything: readonly { message: string; path: Array<string | number> }[] | undefined) {
        return (everything ?? []).filter((issue) => issue.path.length === 0);
    }
</script>

{#snippet methodTabs()}
    <Tabs value={method} onValueChange={(value) => (method = value as "phone" | "email")} class="w-full">
        <TabsList class="w-full">
            <TabsTrigger value="phone" class="flex-1">شماره موبایل</TabsTrigger>
            <TabsTrigger value="email" class="flex-1">ایمیل</TabsTrigger>
        </TabsList>
    </Tabs>
{/snippet}

{#snippet newPasswordField(remote: typeof resetPassword | typeof resetPasswordWithEmail)}
    <Field data-invalid={!!remote.fields.password.issues()}>
        <FieldLabel required={true}>رمز عبور جدید</FieldLabel>
        <InputGroup>
            <InputGroupInput
                type={show_password ? "text" : "password"}
                dir="ltr"
                bind:value={formData.password}
                autocomplete="new-password"
                aria-invalid={!!remote.fields.password.issues()}
            />
            <InputGroupAddon align="inline-end">
                <InputGroupButton onclick={() => (show_password = !show_password)}>
                    {#if show_password}
                        <HugeiconsIcon icon={EyeClosedIcon} size={24} />
                    {:else}
                        <HugeiconsIcon icon={EyeIcon} size={24} />
                    {/if}
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>
        {#each remote.fields.password.issues() as issue (issue)}
            <FieldError>{issue.message}</FieldError>
        {/each}
    </Field>
{/snippet}

{#if step === "identifier"}
    <div class="relative z-20 flex-1 pb-4 flex flex-col" in:fly={{ y: 12, duration: 200 }}>
        <div class="flex flex-col gap-2 mt-auto">
            <h2 class="prose prose-2xl font-bold text-foreground">بازیابی رمز عبور</h2>
            <p class="prose prose-sm text-foreground">
                {#if method === "email"}
                    آدرس ایمیل حسابت رو وارد کن تا کد تأیید برات بفرستیم
                {:else}
                    شماره موبایل حسابت رو وارد کن تا کد تأیید برات بفرستیم
                {/if}
            </p>
        </div>
        <div class="mt-6">{@render methodTabs()}</div>
        {#if method === "phone"}
            <form
                class="flex flex-col gap-4 mt-6"
                {...requestPasswordResetOtp.enhance(async (form) => {
                    if (await form.submit()) {
                        startCooldown();
                        step = "otp";
                    }
                })}
            >
                <FieldSet>
                    <FieldGroup class="gap-2">
                        <Field data-invalid={!!requestPasswordResetOtp.fields.phone_number.issues()}>
                            <FieldLabel for="reset_phone" required={true}>شماره موبایل</FieldLabel>
                            <Input
                                id="reset_phone"
                                type="tel"
                                dir="ltr"
                                inputmode="tel"
                                autocomplete="tel"
                                placeholder="09xxxxxxxxx"
                                bind:value={formData.phone_number}
                                aria-invalid={!!requestPasswordResetOtp.fields.phone_number.issues()}
                            />
                            {#each requestPasswordResetOtp.fields.phone_number.issues() as issue (issue)}
                                <FieldError>{issue.message}</FieldError>
                            {/each}
                        </Field>
                        <input
                            aria-hidden="true"
                            {...requestPasswordResetOtp.fields.phone_number.as("hidden", formData.phone_number)}
                        />
                        {#each formIssues(requestPasswordResetOtp.fields.allIssues()) as issue (issue)}
                            <p class="text-destructive text-sm" role="alert" aria-live="polite">
                                {issue.message}
                            </p>
                        {/each}
                    </FieldGroup>
                </FieldSet>
                <Button type="submit" size="lg" disabled={!!requestPasswordResetOtp.pending}>دریافت کد تأیید</Button>
            </form>
        {:else}
            <form
                class="flex flex-col gap-4 mt-6"
                {...requestEmailPasswordResetOtp.enhance(async (form) => {
                    if (await form.submit()) {
                        startCooldown();
                        step = "otp";
                    }
                })}
            >
                <FieldSet>
                    <FieldGroup class="gap-2">
                        <Field data-invalid={!!requestEmailPasswordResetOtp.fields.email.issues()}>
                            <FieldLabel for="reset_email" required={true}>ایمیل</FieldLabel>
                            <Input
                                id="reset_email"
                                type="email"
                                dir="ltr"
                                inputmode="email"
                                autocomplete="email"
                                placeholder="you@example.com"
                                bind:value={formData.email}
                                aria-invalid={!!requestEmailPasswordResetOtp.fields.email.issues()}
                            />
                            {#each requestEmailPasswordResetOtp.fields.email.issues() as issue (issue)}
                                <FieldError>{issue.message}</FieldError>
                            {/each}
                        </Field>
                        <input aria-hidden="true" {...requestEmailPasswordResetOtp.fields.email.as("hidden", formData.email)} />
                        {#each formIssues(requestEmailPasswordResetOtp.fields.allIssues()) as issue (issue)}
                            <p class="text-destructive text-sm" role="alert" aria-live="polite">
                                {issue.message}
                            </p>
                        {/each}
                    </FieldGroup>
                </FieldSet>
                <Button type="submit" size="lg" disabled={!!requestEmailPasswordResetOtp.pending}>دریافت کد تأیید</Button>
            </form>
        {/if}
        <div class="flex flex-col gap-2 mt-auto">
            <Button type="button" size="lg" variant="ghost" onclick={goBack}>بازگشت</Button>
        </div>
    </div>
{:else if step === "otp"}
    <div class="relative z-20 flex-1 pb-4 flex flex-col" in:fly={{ y: 12, duration: 200 }}>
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
                ارسال شد.
            </p>
        </div>
        {#if method === "phone"}
            <form
                class="flex flex-col gap-4 mt-6"
                {...verifyPasswordResetOtp.enhance(async (form) => {
                    await form.submit();
                    const token = (form.result as { token?: string } | undefined)?.token;
                    if (token) {
                        resetToken = token;
                        step = "password";
                    }
                })}
            >
                <FieldSet>
                    <FieldGroup class="gap-2">
                        <Field data-invalid={!!verifyPasswordResetOtp.fields.code.issues()}>
                            <FieldLabel for="reset_otp_code" required={true}>کد تأیید</FieldLabel>
                            <Input
                                {...verifyPasswordResetOtp.fields.code.as("text")}
                                id="reset_otp_code"
                                inputmode="numeric"
                                autocomplete="one-time-code"
                                maxlength={6}
                                pattern="[0-9]*"
                                class="text-center text-lg tracking-[0.5em]"
                                aria-invalid={!!verifyPasswordResetOtp.fields.code.issues()}
                            />
                            {#each verifyPasswordResetOtp.fields.code.issues() as issue (issue)}
                                <FieldError>{issue.message}</FieldError>
                            {/each}
                        </Field>
                        <input
                            aria-hidden="true"
                            {...verifyPasswordResetOtp.fields.phone_number.as("hidden", formData.phone_number)}
                        />
                        {#each formIssues(verifyPasswordResetOtp.fields.allIssues()) as issue (issue)}
                            <p class="text-destructive text-sm" role="alert" aria-live="polite">
                                {issue.message}
                            </p>
                        {/each}
                    </FieldGroup>
                </FieldSet>
                <Button type="submit" size="lg" disabled={!!verifyPasswordResetOtp.pending}>تأیید کد</Button>
            </form>
        {:else}
            <form
                class="flex flex-col gap-4 mt-6"
                {...verifyEmailPasswordResetOtp.enhance(async (form) => {
                    await form.submit();
                    const token = (form.result as { token?: string } | undefined)?.token;
                    if (token) {
                        resetToken = token;
                        step = "password";
                    }
                })}
            >
                <FieldSet>
                    <FieldGroup class="gap-2">
                        <Field data-invalid={!!verifyEmailPasswordResetOtp.fields.code.issues()}>
                            <FieldLabel for="reset_otp_code" required={true}>کد تأیید</FieldLabel>
                            <Input
                                {...verifyEmailPasswordResetOtp.fields.code.as("text")}
                                id="reset_otp_code"
                                inputmode="numeric"
                                autocomplete="one-time-code"
                                maxlength={6}
                                pattern="[0-9]*"
                                class="text-center text-lg tracking-[0.5em]"
                                aria-invalid={!!verifyEmailPasswordResetOtp.fields.code.issues()}
                            />
                            {#each verifyEmailPasswordResetOtp.fields.code.issues() as issue (issue)}
                                <FieldError>{issue.message}</FieldError>
                            {/each}
                        </Field>
                        <input aria-hidden="true" {...verifyEmailPasswordResetOtp.fields.email.as("hidden", formData.email)} />
                        {#each formIssues(verifyEmailPasswordResetOtp.fields.allIssues()) as issue (issue)}
                            <p class="text-destructive text-sm" role="alert" aria-live="polite">
                                {issue.message}
                            </p>
                        {/each}
                    </FieldGroup>
                </FieldSet>
                <Button type="submit" size="lg" disabled={!!verifyEmailPasswordResetOtp.pending}>تأیید کد</Button>
            </form>
        {/if}
        <div class="flex flex-col gap-2 mt-auto">
            {#if method === "phone"}
                <form
                    {...resendPasswordResetOtp.enhance(async (form) => {
                        if (await form.submit()) startCooldown();
                    })}
                >
                    <input
                        aria-hidden="true"
                        {...resendPasswordResetOtp.fields.phone_number.as("hidden", formData.phone_number)}
                    />
                    <Button
                        type="submit"
                        size="lg"
                        variant="ghost"
                        class="w-full"
                        disabled={cooldown > 0 || !!resendPasswordResetOtp.pending}
                    >
                        {cooldown > 0 ? `ارسال مجدد در ${cooldown.toLocaleString("fa-IR")} ثانیه` : "ارسال مجدد کد"}
                    </Button>
                    {#each formIssues(resendPasswordResetOtp.fields.allIssues()) as issue (issue)}
                        <p class="text-destructive text-sm" role="alert" aria-live="polite">
                            {issue.message}
                        </p>
                    {/each}
                </form>
            {:else}
                <form
                    {...resendEmailPasswordResetOtp.enhance(async (form) => {
                        if (await form.submit()) startCooldown();
                    })}
                >
                    <input aria-hidden="true" {...resendEmailPasswordResetOtp.fields.email.as("hidden", formData.email)} />
                    <Button
                        type="submit"
                        size="lg"
                        variant="ghost"
                        class="w-full"
                        disabled={cooldown > 0 || !!resendEmailPasswordResetOtp.pending}
                    >
                        {cooldown > 0 ? `ارسال مجدد در ${cooldown.toLocaleString("fa-IR")} ثانیه` : "ارسال مجدد کد"}
                    </Button>
                    {#each formIssues(resendEmailPasswordResetOtp.fields.allIssues()) as issue (issue)}
                        <p class="text-destructive text-sm" role="alert" aria-live="polite">
                            {issue.message}
                        </p>
                    {/each}
                </form>
            {/if}
            <Button type="button" size="lg" variant="ghost" onclick={() => (step = "identifier")}>بازگشت</Button>
        </div>
    </div>
{:else if step === "password"}
    <div class="relative z-20 flex-1 pb-4 flex flex-col" in:fly={{ y: 12, duration: 200 }}>
        <div class="flex flex-col gap-2 mt-auto">
            <h2 class="prose prose-2xl font-bold text-foreground">تعیین رمز عبور جدید</h2>
            <p class="prose prose-sm text-foreground">رمز عبور جدیدت رو وارد کن تا حسابت بازیابی بشه</p>
        </div>
        {#if method === "phone"}
            <form
                class="flex flex-col gap-4 mt-6"
                {...resetPassword.enhance(async (form) => {
                    if (await form.submit()) step = "done";
                })}
            >
                <FieldSet>
                    <FieldGroup class="gap-2">
                        {@render newPasswordField(resetPassword)}
                        <input aria-hidden="true" {...resetPassword.fields.phone_number.as("hidden", formData.phone_number)} />
                        <input aria-hidden="true" {...resetPassword.fields.token.as("hidden", resetToken)} />
                        {#if formData.password}
                            <input aria-hidden="true" {...resetPassword.fields.password.as("hidden", formData.password)} />
                        {/if}
                        {#each formIssues(resetPassword.fields.allIssues()) as issue (issue)}
                            <p class="text-destructive text-sm" role="alert" aria-live="polite">
                                {issue.message}
                            </p>
                        {/each}
                    </FieldGroup>
                </FieldSet>
                <Button type="submit" size="lg" disabled={!!resetPassword.pending}>تغییر رمز عبور</Button>
            </form>
        {:else}
            <form
                class="flex flex-col gap-4 mt-6"
                {...resetPasswordWithEmail.enhance(async (form) => {
                    if (await form.submit()) step = "done";
                })}
            >
                <FieldSet>
                    <FieldGroup class="gap-2">
                        {@render newPasswordField(resetPasswordWithEmail)}
                        <input aria-hidden="true" {...resetPasswordWithEmail.fields.email.as("hidden", formData.email)} />
                        <input aria-hidden="true" {...resetPasswordWithEmail.fields.token.as("hidden", resetToken)} />
                        {#if formData.password}
                            <input
                                aria-hidden="true"
                                {...resetPasswordWithEmail.fields.password.as("hidden", formData.password)}
                            />
                        {/if}
                        {#each formIssues(resetPasswordWithEmail.fields.allIssues()) as issue (issue)}
                            <p class="text-destructive text-sm" role="alert" aria-live="polite">
                                {issue.message}
                            </p>
                        {/each}
                    </FieldGroup>
                </FieldSet>
                <Button type="submit" size="lg" disabled={!!resetPasswordWithEmail.pending}>تغییر رمز عبور</Button>
            </form>
        {/if}
        <div class="flex flex-col gap-2 mt-auto">
            <Button type="button" size="lg" variant="ghost" onclick={goBack}>بازگشت</Button>
        </div>
    </div>
{:else}
    <div class="relative z-20 flex-1 pb-4 flex flex-col" in:fly={{ y: 12, duration: 200 }}>
        <div class="flex flex-col gap-2 mt-auto">
            <h2 class="prose prose-2xl font-bold text-foreground">رمز عبورت تغییر کرد</h2>
            <p class="prose prose-sm text-foreground">حالا می‌تونی با رمز جدید وارد حسابت بشی</p>
        </div>
        <div class="flex flex-col gap-2 mt-auto">
            <Button type="button" size="lg" onclick={goBack}>ورود به حساب</Button>
        </div>
    </div>
{/if}
