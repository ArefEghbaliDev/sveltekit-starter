<script lang="ts">
    import { Button } from "@fitness/ui";
    import { BellIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { onDestroy } from "svelte";
    import { getPendingRequestSummary } from "../data.remote.ts";

    const summary = getPendingRequestSummary();
    const total = $derived(summary.current?.total ?? 0);

    let previous: { planCount: number; connectionCount: number } | null = null;
    let shakes = $state(0);
    let shakeTimer: ReturnType<typeof setTimeout> | undefined;

    $effect(() => {
        const current = summary.current;
        if (!current) return;

        const prev = previous;
        previous = { planCount: current.planCount, connectionCount: current.connectionCount };
        if (!prev) return;

        if (current.planCount <= prev.planCount && current.connectionCount <= prev.connectionCount) {
            return;
        }

        shakes += 1;
        clearTimeout(shakeTimer);
        shakeTimer = setTimeout(() => (shakes = 0), 600);
    });

    onDestroy(() => clearTimeout(shakeTimer));

    const ariaLabel = $derived.by(() => {
        const current = summary.current;

        if (!current || current.total === 0) return "اعلان‌ها";

        const parts: string[] = [];

        if (current.planCount > 0) parts.push(`${current.planCount} درخواست برنامه`);
        if (current.connectionCount > 0) parts.push(`${current.connectionCount} درخواست اتصال`);

        return `اعلان‌ها؛ ${parts.join(" و ")}`;
    });
</script>

<Button href="/plan-requests" variant="outline" size="icon" class="relative shrink-0" aria-label={ariaLabel}>
    {#key shakes}
        <span class={shakes > 0 ? "bell-shake" : undefined} aria-hidden="true">
            <HugeiconsIcon icon={BellIcon} size={20} />
        </span>
    {/key}
    {#if total > 0}
        <span
            class="absolute -top-1 -inset-e-1 min-w-5 h-5 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center pointer-events-none"
            aria-hidden="true"
        >
            {total > 99 ? "99+" : total}
        </span>
    {/if}
</Button>

<style>
    .bell-shake {
        display: inline-flex;
        transform-origin: 50% 10%;
        animation: bell-shake 550ms var(--motion-ease-out);
    }

    @keyframes bell-shake {
        0% {
            transform: rotate(0deg);
        }
        20% {
            transform: rotate(-12deg);
        }
        45% {
            transform: rotate(10deg);
        }
        70% {
            transform: rotate(-6deg);
        }
        85% {
            transform: rotate(3deg);
        }
        100% {
            transform: rotate(0deg);
        }
    }
</style>
