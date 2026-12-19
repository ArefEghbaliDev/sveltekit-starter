<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import { AUTH_URL } from "$app/env/public";
    import { ArrowRight02Icon, Logout03Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Button, FieldError } from "@fitness/ui";

    import {
        changeSubscription,
        getCurrentSubscriptionPlanId,
        getSubscriptionPlans,
    } from "#lib/features/onboarding/data.remote.ts";
    import PlanPicker from "#lib/features/onboarding/components/plan-picker.svelte";

    let selectedPlanId = $state<string | null>(null);
    let submitError = $state("");
    let submitting = $state(false);

    const plans = $derived(await getSubscriptionPlans());
    const currentPlanP = getCurrentSubscriptionPlanId();
    const currentPlanId = $derived(currentPlanP.current ?? null);
    const subscriptionRequired = $derived(page.data.subscriptionRequired);
    const signOut = () => window.location.assign(`${AUTH_URL}/logout`);

    // Pre-select the current plan once plans and current plan have loaded;
    // fall back to the trial (or first plan), like onboarding.
    $effect(() => {
        if (selectedPlanId !== null) return;
        if (currentPlanP.current === undefined && !currentPlanP.error) return;

        const preferredId =
            plans.find((plan) => plan.id === currentPlanId)?.id ??
            plans.find((plan) => plan.duration === "trial")?.id ??
            plans[0]?.id ??
            null;

        if (preferredId !== null) selectedPlanId = preferredId;
    });

    async function handleSubmit(event: SubmitEvent) {
        event.preventDefault();
        submitError = "";

        if (!selectedPlanId || submitting) return;

        submitting = true;
        try {
            await changeSubscription({ subscriptionId: selectedPlanId });
            await goto("/profile");
        } catch (err) {
            console.error("change subscription failed", err);
            submitError = "ثبت اشتراک ناموفق بود، دوباره تلاش کنید";
        } finally {
            submitting = false;
        }
    }
</script>

<svelte:head><title>اشتراک | GymLab</title></svelte:head>

<main class="flex flex-col flex-1 lg:max-w-lg lg:mx-auto lg:w-lg min-h-dvh">
    <header class="p-4 pb-3 flex items-center justify-between">
        {#if subscriptionRequired}
            <Button type="button" variant="outline" size="icon" onclick={signOut} aria-label="خروج از حساب">
                <HugeiconsIcon icon={Logout03Icon} size={20} />
            </Button>
        {:else}
            <Button type="button" variant="outline" size="icon" href="/profile" aria-label="بازگشت به پروفایل">
                <HugeiconsIcon icon={ArrowRight02Icon} size={20} />
            </Button>
        {/if}
        <p class="prose prose-lg text-foreground font-medium">اشتراک</p>
        <span class="w-10" aria-hidden="true"></span>
    </header>
    <form class="flex flex-col flex-1" onsubmit={handleSubmit}>
        <div class="p-4 pt-0 flex flex-col gap-4 flex-1">
            <section class="flex flex-col gap-2" aria-labelledby="subscription-plan-title">
                <h1 id="subscription-plan-title" class="prose prose-lg text-foreground font-bold">پلنت را انتخاب کن</h1>
                <p class="prose prose-sm text-muted-foreground leading-5">
                    با پلن رایگان شروع کن یا از همین اول یک اشتراک بلندمدت بگیر.
                </p>
            </section>
            <PlanPicker {plans} bind:selectedPlanId />
        </div>
        <div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex flex-col gap-2">
            {#if submitError}
                <FieldError>{submitError}</FieldError>
            {/if}
            <Button type="submit" class="w-full" disabled={submitting || !selectedPlanId || plans.length === 0}>
                {submitting ? "در حال ثبت اشتراک…" : "ارتقاء اشتراک"}
            </Button>
        </div>
    </form>
</main>
