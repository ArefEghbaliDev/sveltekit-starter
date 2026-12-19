<script lang="ts">
    import { type LoginInput } from "@fitness/schema";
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
        TabsContent,
        TabsList,
        TabsTrigger,
    } from "@fitness/ui";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { EyeClosedIcon, EyeIcon } from "@hugeicons/core-free-icons";
    import { login, loginWithEmail } from "../../routes/remote";

    let { goBack, onForgotPassword }: { goBack: () => void; onForgotPassword: () => void } = $props();

    let method: "phone" | "email" = $state("phone");

    let formData: LoginInput & { email: string } = $state({
        phone_number: "",
        email: "",
        password: "",
    });

    let show_password = $state<boolean>(false);

    function formIssues(everything: readonly { message: string; path: Array<string | number> }[] | undefined) {
        return (everything ?? []).filter((issue) => issue.path.length === 0);
    }
</script>

{#snippet passwordField(invalid: boolean, issues: readonly { message: string }[] | undefined)}
    <Field data-invalid={invalid}>
        <FieldLabel required={true}>رمز عبور</FieldLabel>
        <InputGroup>
            <InputGroupInput
                type={show_password ? "text" : "password"}
                dir="ltr"
                bind:value={formData.password}
                aria-invalid={invalid}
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
        {#each issues ?? [] as issue (issue)}
            <FieldError>{issue.message}</FieldError>
        {/each}
    </Field>
{/snippet}

<Tabs bind:value={method} class="relative z-20 flex-1 pb-4 flex flex-col">
    <TabsList class="w-full mt-auto">
        <TabsTrigger value="phone" class="flex-1">شماره موبایل</TabsTrigger>
        <TabsTrigger value="email" class="flex-1">ایمیل</TabsTrigger>
    </TabsList>
    <TabsContent value="phone" class="flex flex-col">
        <form class="relative z-20 flex-1 pb-4 flex flex-col" {...login}>
            <FieldSet class="flex flex-col mt-auto">
                <FieldGroup class="flex-1">
                    <Field data-invalid={!!login.fields.phone_number.issues()}>
                        <FieldLabel required={true}>شماره موبایل</FieldLabel>
                        <Input
                            type="tel"
                            dir="ltr"
                            inputmode="tel"
                            autocomplete="tel"
                            placeholder="09xxxxxxxxx"
                            bind:value={formData.phone_number}
                            aria-invalid={!!login.fields.phone_number.issues()}
                        />
                        {#each login.fields.phone_number.issues() as issue (issue)}
                            <FieldError>{issue.message}</FieldError>
                        {/each}
                    </Field>
                    {@render passwordField(!!login.fields.password.issues(), login.fields.password.issues())}
                    <input aria-hidden="true" {...login.fields.phone_number.as("hidden", formData.phone_number)} />
                    <input aria-hidden="true" {...login.fields.password.as("hidden", formData.password)} />
                    {#each formIssues(login.fields.allIssues()) as issue (issue)}
                        <p class="text-destructive text-sm" role="alert" aria-live="polite">
                            {issue.message}
                        </p>
                    {/each}
                </FieldGroup>
            </FieldSet>
            <div class="flex flex-col gap-2 mt-auto">
                <Button type="submit" size="lg" disabled={!!login.pending}>ورود به حساب</Button>
                <Button type="button" size="sm" variant="ghost" onclick={onForgotPassword}>رمز عبور را فراموش کرده‌اید؟</Button>
                <Button type="button" size="sm" variant="ghost" onclick={goBack}>بازگشت</Button>
            </div>
        </form>
    </TabsContent>
    <TabsContent value="email" class="flex flex-col">
        <form class="relative z-20 flex-1 pb-4 flex flex-col" {...loginWithEmail}>
            <FieldSet class="flex flex-col mt-auto">
                <FieldGroup class="flex-1">
                    <Field data-invalid={!!loginWithEmail.fields.email.issues()}>
                        <FieldLabel required={true}>ایمیل</FieldLabel>
                        <Input
                            type="email"
                            dir="ltr"
                            inputmode="email"
                            autocomplete="email"
                            placeholder="you@example.com"
                            bind:value={formData.email}
                            aria-invalid={!!loginWithEmail.fields.email.issues()}
                        />
                        {#each loginWithEmail.fields.email.issues() as issue (issue)}
                            <FieldError>{issue.message}</FieldError>
                        {/each}
                    </Field>
                    {@render passwordField(!!loginWithEmail.fields.password.issues(), loginWithEmail.fields.password.issues())}
                    <input aria-hidden="true" {...loginWithEmail.fields.email.as("hidden", formData.email)} />
                    <input aria-hidden="true" {...loginWithEmail.fields.password.as("hidden", formData.password)} />
                    {#each formIssues(loginWithEmail.fields.allIssues()) as issue (issue)}
                        <p class="text-destructive text-sm" role="alert" aria-live="polite">
                            {issue.message}
                        </p>
                    {/each}
                </FieldGroup>
            </FieldSet>
            <div class="flex flex-col gap-2 mt-auto">
                <Button type="submit" size="lg" disabled={!!loginWithEmail.pending}>ورود به حساب</Button>
                <Button type="button" size="sm" variant="ghost" onclick={onForgotPassword}>رمز عبور را فراموش کرده‌اید؟</Button>
                <Button type="button" size="sm" variant="ghost" onclick={goBack}>بازگشت</Button>
            </div>
        </form>
    </TabsContent>
</Tabs>
