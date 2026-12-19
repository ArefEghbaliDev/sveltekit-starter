<script lang="ts">
    import { CheckIcon, InformationCircleIcon, User02Icon, XIcon } from "@hugeicons/core-free-icons";
    import { Button } from "@fitness/ui";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PendingTraineeRequest } from "../types.ts";

    type Props = {
        request: PendingTraineeRequest;
        onAccept: () => void | Promise<void>;
        onReject: () => void | Promise<void>;
    };

    let { request, onAccept, onReject }: Props = $props();

    let accepting = $state(false);
    let rejecting = $state(false);

    async function handleAccept() {
        accepting = true;
        try {
            await onAccept();
        } finally {
            accepting = false;
        }
    }

    async function handleReject() {
        rejecting = true;
        try {
            await onReject();
        } finally {
            rejecting = false;
        }
    }
</script>

<div class="rounded-lg bg-card border border-border p-3 flex flex-col justify-between gap-3 shadow-2xs">
    <div class="flex items-center gap-3 flex-1 min-w-0">
        <div class="w-10 h-10 rounded-full bg-secondary shrink-0 flex items-center justify-center">
            <HugeiconsIcon icon={User02Icon} size={16} />
        </div>
        <div class="flex flex-col min-w-0 flex-1">
            <p class="prose prose-sm text-foreground font-medium truncate">
                {request.name}
            </p>
            <p class="prose prose-xs text-muted-foreground truncate">
                {request.province} · {request.city}
            </p>
        </div>
    </div>
    <p class="flex items-start gap-1.5 prose prose-xs text-muted-foreground leading-5">
        <HugeiconsIcon icon={InformationCircleIcon} size={14} class="shrink-0 mt-0.5" />
        با پذیرش این ورزشکار، شماره تلفن و راه‌های ارتباطی تو تا وقتی وصل است برای او نمایش داده می‌شود.
    </p>
    <div class="flex gap-2 shrink-0">
        <Button type="button" size="sm" disabled={accepting} onclick={handleAccept} class="flex-1">
            <HugeiconsIcon icon={CheckIcon} size={20} />
            {#if accepting}
                در حال پذیرش…
            {:else}
                پذیرش
            {/if}
        </Button>
        <Button type="button" variant="destructive" size="sm" disabled={rejecting} onclick={handleReject} class="flex-1">
            <HugeiconsIcon icon={XIcon} size={20} />
            {#if rejecting}
                در حال پاسخ…
            {:else}
                رد
            {/if}
        </Button>
    </div>
</div>
