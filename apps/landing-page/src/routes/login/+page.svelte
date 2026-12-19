<script lang="ts">
    import LoginForm from "#lib/components/login-form.svelte";
    import SignupForm from "#lib/components/signup-form.svelte";
    import ResetPasswordForm from "#lib/components/reset-password-form.svelte";
    import { Button } from "@fitness/ui";
    import { ChevronRightIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { fly } from "svelte/transition";

    let step: "idle" | "signup" | "login" | "reset" = $state("idle");

    function goBack() {
        step = step === "reset" ? "login" : "idle";
    }
</script>

<svelte:head>
    <title>ورود | GymLab</title>
</svelte:head>
<main class="bg-black flex flex-col lg:flex-row">
    <div class="flex flex-col flex-1 lg:flex-auto lg:max-w-lg lg:mx-auto gap-4 login-container p-4">
        <div class="flex items-center justify-center relative">
            {#if step !== "idle"}
                <Button type="button" variant="outline" size="icon" onclick={goBack} class="absolute right-0">
                    <HugeiconsIcon icon={ChevronRightIcon} size={20} />
                </Button>
            {/if}
            <img src="/images/logo.png" alt="GymLab" width="72px" class="lg:w-23" />
        </div>
        {#key step}
            <div class="flex flex-col flex-1" in:fly={{ y: 12, duration: 200 }}>
                {#if step === "idle"}
                    <div class="flex flex-col items-center gap-4 mt-auto pb-5">
                        <h1 class="prose prose-2xl text-foreground text-center font-bold leading-none">
                            بهترین ورژن از خودت رو بساز
                        </h1>
                        <p class="prose text-foreground text-center">پلتفرم اختصاصی مربیان و ورزشکاران</p>
                        <Button type="button" size="lg" class="w-full" onclick={() => (step = "login")}>ورود به حساب</Button>
                        <Button type="button" size="lg" class="w-full" variant="outline" onclick={() => (step = "signup")}
                            >ساخت حساب کاربری</Button
                        >
                    </div>
                {:else if step === "login"}
                    <LoginForm {goBack} onForgotPassword={() => (step = "reset")} />
                {:else if step === "signup"}
                    <SignupForm {goBack} />
                {:else}
                    <ResetPasswordForm {goBack} />
                {/if}
            </div>
        {/key}
    </div>
</main>

<style>
    .login-container {
        background: linear-gradient(to bottom, rgba(0, 0, 0, 0.3) 10%, rgba(0, 0, 0, 1) 70%), url("/images/login_bg.jpg");
        background-size: cover;
        backdrop-filter: blur(3px);
        min-height: 100dvh;
    }

    :global(main) {
        padding-bottom: 0px;
    }
</style>
