<script lang="ts">
    import type { SignupInput } from "@fitness/schema";
    import {
        Alert,
        AlertDescription,
        AlertTitle,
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
        Label,
        RadioGroup,
        RadioGroupItem,
        Tabs,
        TabsList,
        TabsTrigger,
    } from "@fitness/ui";
    import ProvinceSelection from "./province-selection.svelte";
    import CitySelection from "./city-selection.svelte";
    import { requestEmailSignupOtp, requestSignupOtp } from "../../routes/remote";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { EyeClosedIcon, EyeIcon } from "@hugeicons/core-free-icons";

    type SignupFormData = SignupInput & { email: string };
    type SignupRemoteForm = typeof requestSignupOtp | typeof requestEmailSignupOtp;

    let {
        formData = $bindable(),
        method,
        onMethodChange,
        goBack,
        onSent,
    }: {
        formData: SignupFormData;
        method: "phone" | "email";
        onMethodChange: (method: "phone" | "email") => void;
        goBack: () => void;
        onSent: () => void;
    } = $props();

    let show_password = $state<boolean>(false);

    function formIssues(everything: readonly { message: string; path: Array<string | number> }[] | undefined) {
        return (everything ?? []).filter((issue) => issue.path.length === 0);
    }
</script>

{#snippet methodTabs()}
    <Tabs value={method} onValueChange={(value) => onMethodChange(value as "phone" | "email")} class="w-full">
        <TabsList class="w-full">
            <TabsTrigger value="phone" class="flex-1">شماره موبایل</TabsTrigger>
            <TabsTrigger value="email" class="flex-1">ایمیل</TabsTrigger>
        </TabsList>
    </Tabs>
{/snippet}

{#snippet nameFields(remote: SignupRemoteForm)}
    <Field data-invalid={!!remote.fields.first_name.issues()}>
        <FieldLabel required={true}>نام</FieldLabel>
        <Input type="text" bind:value={formData.first_name} aria-invalid={!!remote.fields.first_name.issues()} />
        {#each remote.fields.first_name.issues() as issue (issue)}
            <FieldError>{issue.message}</FieldError>
        {/each}
    </Field>
    <Field data-invalid={!!remote.fields.last_name.issues()}>
        <FieldLabel required={true}>نام خانوادگی</FieldLabel>
        <Input type="text" bind:value={formData.last_name} aria-invalid={!!remote.fields.last_name.issues()} />
        {#each remote.fields.last_name.issues() as issue (issue)}
            <FieldError>{issue.message}</FieldError>
        {/each}
    </Field>
    <input aria-hidden="true" {...remote.fields.first_name.as("hidden", formData.first_name)} />
    <input aria-hidden="true" {...remote.fields.last_name.as("hidden", formData.last_name)} />
{/snippet}

{#snippet restFields(remote: SignupRemoteForm)}
    <Field data-invalid={!!remote.fields.password.issues()}>
        <FieldLabel required={true}>رمز عبور</FieldLabel>
        <InputGroup>
            <InputGroupInput
                type={show_password ? "text" : "password"}
                dir="ltr"
                bind:value={formData.password}
                autocomplete="off"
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
    <Field data-invalid={!!remote.fields.province.issues()}>
        <FieldLabel required={true}>استان</FieldLabel>
        <ProvinceSelection
            onSelect={(value) => {
                formData.province = value;
                formData.city = "";
            }}
        />
        {#each remote.fields.province.issues() as issue (issue)}
            <FieldError>{issue.message}</FieldError>
        {/each}
    </Field>
    <Field data-invalid={!!remote.fields.city.issues()}>
        <FieldLabel required={true}>شهر</FieldLabel>
        <CitySelection province={formData.province} value={formData.city} onSelect={(value) => (formData.city = value)} />
        {#each remote.fields.city.issues() as issue (issue)}
            <FieldError>{issue.message}</FieldError>
        {/each}
    </Field>
    <Field class="pb-6">
        <FieldLabel required={true}>جنسیت</FieldLabel>
        <RadioGroup
            class="flex items-center justify-start gap-10"
            value={formData.gender}
            onValueChange={(value: string) => (formData.gender = value as "male" | "female")}
        >
            <Label for="male">
                مرد
                <RadioGroupItem value="male" id="male" />
            </Label>
            <Label for="female">
                زن
                <RadioGroupItem value="female" id="female" />
            </Label>
        </RadioGroup>
    </Field>
    <input aria-hidden="true" {...remote.fields.password.as("hidden", formData.password)} />
    <input aria-hidden="true" {...remote.fields.province.as("hidden", formData.province)} />
    <input aria-hidden="true" {...remote.fields.city.as("hidden", formData.city)} />
    <input aria-hidden="true" {...remote.fields.gender.as("hidden", formData.gender)} />
    <input aria-hidden="true" {...remote.fields.user_type.as("hidden", formData.user_type)} />
{/snippet}

{#if method === "phone"}
    <form
        class="relative z-20 flex-1 pb-4 flex flex-col"
        {...requestSignupOtp.enhance(async (form) => {
            if (await form.submit()) onSent();
        })}
    >
        <FieldSet class="flex-1 flex flex-col">
            <FieldGroup class="flex-1">
                <div class="mt-auto">{@render methodTabs()}</div>
                {@render nameFields(requestSignupOtp)}
                <Field data-invalid={!!requestSignupOtp.fields.phone_number.issues()}>
                    <FieldLabel required={true}>شماره موبایل</FieldLabel>
                    <Input
                        type="tel"
                        dir="ltr"
                        inputmode="tel"
                        autocomplete="tel"
                        placeholder="09xxxxxxxxx"
                        bind:value={formData.phone_number}
                        aria-invalid={!!requestSignupOtp.fields.phone_number.issues()}
                    />
                    {#each requestSignupOtp.fields.phone_number.issues() as issue (issue)}
                        <FieldError>{issue.message}</FieldError>
                    {/each}
                </Field>
                {@render restFields(requestSignupOtp)}
                <input aria-hidden="true" {...requestSignupOtp.fields.phone_number.as("hidden", formData.phone_number)} />
                {#each formIssues(requestSignupOtp.fields.allIssues()) as issue (issue)}
                    <p class="text-destructive text-sm" role="alert" aria-live="polite">
                        {issue.message}
                    </p>
                {/each}
                <div class="flex flex-col gap-2 mt-auto sticky bottom-0 bg-black">
                    <Button type="submit" size="lg" disabled={!!requestSignupOtp.pending}>
                        {requestSignupOtp.pending ? "در حال ارسال..." : "دریافت کد تأیید"}
                    </Button>
                    <Button type="button" size="lg" variant="ghost" onclick={goBack}>بازگشت</Button>
                </div>
            </FieldGroup>
        </FieldSet>
    </form>
{:else}
    <form
        class="relative z-20 flex-1 pb-4 flex flex-col"
        {...requestEmailSignupOtp.enhance(async (form) => {
            if (await form.submit()) onSent();
        })}
    >
        <FieldSet class="flex-1 flex flex-col">
            <FieldGroup class="flex-1">
                <div class="mt-auto">{@render methodTabs()}</div>
                <Alert>
                    <AlertTitle>توجه</AlertTitle>
                    <AlertDescription
                        >در صورت قطعی اینترنت بین الملل استفاده از این روش برای ثبت نام امکانپذیر نمی باشد.</AlertDescription
                    >
                </Alert>
                {@render nameFields(requestEmailSignupOtp)}
                <Field data-invalid={!!requestEmailSignupOtp.fields.email.issues()}>
                    <FieldLabel required={true}>ایمیل</FieldLabel>
                    <Input
                        type="email"
                        dir="ltr"
                        inputmode="email"
                        autocomplete="email"
                        placeholder="you@example.com"
                        bind:value={formData.email}
                        aria-invalid={!!requestEmailSignupOtp.fields.email.issues()}
                    />
                    {#each requestEmailSignupOtp.fields.email.issues() as issue (issue)}
                        <FieldError>{issue.message}</FieldError>
                    {/each}
                </Field>
                {@render restFields(requestEmailSignupOtp)}
                <input aria-hidden="true" {...requestEmailSignupOtp.fields.email.as("hidden", formData.email)} />
                {#each formIssues(requestEmailSignupOtp.fields.allIssues()) as issue (issue)}
                    <p class="text-destructive text-sm" role="alert" aria-live="polite">
                        {issue.message}
                    </p>
                {/each}
                <div class="flex flex-col gap-2 mt-auto sticky bottom-0 bg-black">
                    <Button type="submit" size="lg" disabled={!!requestEmailSignupOtp.pending}>
                        {requestEmailSignupOtp.pending ? "در حال ارسال..." : "دریافت کد تأیید"}
                    </Button>
                    <Button type="button" size="lg" variant="ghost" onclick={goBack}>بازگشت</Button>
                </div>
            </FieldGroup>
        </FieldSet>
    </form>
{/if}
