<script lang="ts">
    import { Button, InputGroup, InputGroupAddon, InputGroupInput } from "@fitness/ui";
    import { CheckmarkBadge01Icon, Search01Icon, User02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { findCoachByCode, submitCoachRequest } from "#lib/features/coach-connection/data.remote.ts";

    type Props = {
        onSuccess?: () => void;
    };
    let { onSuccess }: Props = $props();

    let step: "code" | "preview" | "success" = $state("code");
    let code = $state("");
    let submitError = $state<string | null>(null);
    let coachNotFound = $state(false);
    let submittingCode = $state(false);
    let submittingRequest = $state(false);
    let coach: {
        id: string;
        name: string;
        image: string | null;
        city: string;
        province: string;
        description: string | null;
    } | null = $state(null);

    async function handleSubmitCode() {
        if (!code || code.length < 6) {
            submitError = "کد معتبر نیست";
            coachNotFound = false;
            return;
        }
        submitError = null;
        coachNotFound = false;
        submittingCode = true;
        try {
            const found = await findCoachByCode({ code: code.trim() });
            coach = found;
            step = "preview";
        } catch (err: any) {
            if (err?.status === 404) {
                coachNotFound = true;
            } else {
                submitError = err instanceof Error ? err.message : "خطا در جستجوی مربی";
            }
        } finally {
            submittingCode = false;
        }
    }

    async function handleSendRequest() {
        if (!coach) return;
        submittingRequest = true;
        try {
            await submitCoachRequest({ coachId: coach.id });
            step = "success";
            await onSuccess?.();
        } catch (err) {
            submitError = err instanceof Error ? err.message : "ارسال درخواست ناموفق بود، دوباره تلاش کنید";
        } finally {
            submittingRequest = false;
        }
    }
</script>

{#if step === "code"}
    <div class="flex-1 flex flex-col">
        <form
            class="flex-1 flex flex-col gap-4"
            onsubmit={(e) => {
                e.preventDefault();
                handleSubmitCode();
            }}
        >
            <InputGroup aria-invalid={!!submitError}>
                <InputGroupAddon>
                    <HugeiconsIcon icon={Search01Icon} size={20} class="text-primary" />
                </InputGroupAddon>
                <InputGroupInput placeholder="کد مربی را وارد کنید" bind:value={code} aria-invalid={!!submitError} />
            </InputGroup>
            {#if coachNotFound}
                <div
                    class="rounded-lg bg-secondary/40 border border-dashed border-border p-6 flex flex-col items-center justify-center gap-1 text-center"
                >
                    <span
                        class="w-12 h-12 rounded-full bg-background text-muted-foreground flex items-center justify-center"
                        aria-hidden="true"
                    >
                        <HugeiconsIcon icon={User02Icon} size={22} />
                    </span>
                    <p class="prose text-foreground font-medium">مربی یافت نشد</p>
                    <p class="prose prose-sm text-muted-foreground leading-5">
                        مربی با این کد پیدا نشد. کد را بررسی کنید و دوباره تلاش کنید.
                    </p>
                </div>
            {:else if submitError}
                <p class="prose prose-sm text-destructive pt-1">{submitError}</p>
            {/if}
            <Button type="submit" class="w-full mt-auto" disabled={submittingCode}>
                {submittingCode ? "در حال بررسی…" : "ثبت کد"}
            </Button>
        </form>
    </div>
{:else if step === "preview"}
    <div class="flex-1 flex flex-col">
        <div class="rounded-lg bg-card border border-border p-4 flex flex-col items-center gap-3 shadow-2xs text-center">
            {#if coach?.image}
                <img src={coach.image} alt={coach.name} class="w-16 h-16 rounded-full object-cover" />
            {:else}
                <div class="w-16 h-16 rounded-full bg-secondary flex items-center justify-center">
                    <HugeiconsIcon icon={User02Icon} size={24} />
                </div>
            {/if}
            <p class="prose text-foreground font-medium">{coach?.name}</p>
            {#if coach?.description}
                <p class="prose prose-sm text-muted-foreground leading-5">
                    {coach.description}
                </p>
            {/if}
            <p class="prose prose-xs text-muted-foreground">{coach?.city}</p>
        </div>
        <Button type="button" class="w-full mt-auto" disabled={submittingRequest} onclick={handleSendRequest}>
            {submittingRequest ? "در حال ارسال…" : "ارسال درخواست اتصال"}
        </Button>
    </div>
{:else if step === "success"}
    <div class="flex-1 flex flex-col items-center justify-center gap-2 text-center">
        <span
            class="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center"
            aria-hidden="true"
        >
            <HugeiconsIcon icon={CheckmarkBadge01Icon} size={20} />
        </span>
        <p class="prose text-foreground font-medium">درخواست ارسال شد</p>
        <p class="prose prose-sm text-muted-foreground leading-5">درخواست اتصال به مربی با موفقیت ثبت شد.</p>
    </div>
{/if}
