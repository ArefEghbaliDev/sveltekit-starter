<script lang="ts">
    import { goto } from "$app/navigation";
    import { untrack } from "svelte";
    import { Button } from "@fitness/ui";
    import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@fitness/ui";
    import { completeMovement, startMovement } from "../data.remote.ts";
    import type { WorkoutMovementStatus, WorkoutMovement } from "../types.ts";
    import { formatDuration } from "../utils.ts";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { CheckmarkBadge01Icon, XIcon, PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";

    type Props = {
        open: boolean;
        sessionId: string;
        readOnly: boolean;
        serverNow: number;
        movement: WorkoutMovement;
        progress: { index: number; total: number; completed: number };
        nextMovement: { id: string; name: string; sets: number; reps: number } | null;
    };

    let { open = $bindable(false), sessionId, readOnly, serverNow, movement, progress, nextMovement }: Props = $props();

    let statusOverride = $state<WorkoutMovementStatus | null>(null);
    let startedAtOverride = $state<number | null>(null);
    let completedAtOverride = $state<number | null>(null);
    let durationOverride = $state<number | null>(null);
    let nextMovementOverride = $state<string | null | undefined>(undefined);
    let justCompleted = $state(false);
    let sessionCompleted = $state(false);
    let planCompleted = $state(false);
    let serverOffset = $state(untrack(() => serverNow - Date.now()));
    let clock = $state(Date.now());
    let pending = $state(false);
    let errorMessage = $state<string | null>(null);
    let isPaused = $state(false);
    let pauseStartMs = $state<number | null>(null);
    let accumulatedPausedSec = $state(0);

    const currentStatus = $derived(statusOverride ?? movement.status);
    const currentStartedAt = $derived(startedAtOverride ?? movement.startedAt?.getTime() ?? null);
    const currentCompletedAt = $derived(completedAtOverride ?? movement.completedAt?.getTime() ?? null);
    const currentDuration = $derived(durationOverride ?? movement.durationSec);
    const currentNextMovementId = $derived(nextMovementOverride === undefined ? nextMovement?.id : nextMovementOverride);

    const pausedAccumulated = $derived(
        accumulatedPausedSec + (isPaused && pauseStartMs !== null ? Math.floor((Date.now() - pauseStartMs) / 1000) : 0),
    );

    const elapsedSec = $derived.by(() => {
        if (currentStatus === "completed") {
            if (currentDuration !== null) return currentDuration;
            if (currentStartedAt !== null && currentCompletedAt !== null) {
                return Math.max(0, Math.round((currentCompletedAt - currentStartedAt) / 1000));
            }
            return 0;
        }

        if (currentStatus === "in_progress" && currentStartedAt !== null) {
            return Math.max(0, Math.floor((clock + serverOffset - currentStartedAt - pausedAccumulated * 1000) / 1000));
        }

        return 0;
    });

    const buttonLabel = $derived(
        planCompleted
            ? "مشاهده پایان برنامه"
            : justCompleted && sessionCompleted
              ? "جلسه بعدی"
              : currentStatus === "not_started"
                ? "شروع حرکت"
                : currentStatus === "in_progress"
                  ? "پایان حرکت"
                  : currentNextMovementId
                    ? "حرکت بعدی"
                    : "پایان جلسه",
    );

    const pendingLabel = $derived(currentStatus === "in_progress" ? "در حال تکمیل..." : "در حال شروع...");

    const timerLabel = $derived(currentStatus === "completed" ? "زمان ثبت‌شده" : "زمان سپری‌شده");

    $effect(() => {
        if (!open || readOnly || currentStatus !== "in_progress" || currentStartedAt === null || isPaused) return;

        clock = Date.now();
        const interval = setInterval(() => {
            clock = Date.now();
        }, 1000);

        return () => clearInterval(interval);
    });

    async function handleStart() {
        pending = true;
        errorMessage = null;

        try {
            const result = await startMovement({ movementId: movement.id });
            statusOverride = result.status as WorkoutMovementStatus;
            startedAtOverride = new Date(result.startedAt).getTime();
            serverOffset = result.serverNow - Date.now();
            clock = Date.now();
            accumulatedPausedSec = 0;
            isPaused = false;
            pauseStartMs = null;
            justCompleted = false;
            sessionCompleted = false;
            planCompleted = false;
        } catch {
            errorMessage = "شروع حرکت ناموفق بود. دوباره تلاش کن.";
        } finally {
            pending = false;
        }
    }

    async function handlePauseResume() {
        if (currentStatus !== "in_progress") return;

        if (!isPaused) {
            isPaused = true;
            pauseStartMs = Date.now();
        } else {
            if (pauseStartMs !== null) {
                accumulatedPausedSec += Math.floor((Date.now() - pauseStartMs) / 1000);
            }
            pauseStartMs = null;
            isPaused = false;
            clock = Date.now();
        }
    }

    async function handleComplete() {
        pending = true;
        errorMessage = null;

        try {
            const result = await completeMovement({ movementId: movement.id });
            statusOverride = "completed";
            completedAtOverride = new Date(result.completedAt).getTime();
            durationOverride = result.durationSec;
            nextMovementOverride = result.nextMovementId;
            justCompleted = true;
            sessionCompleted = result.sessionCompleted;
            planCompleted = result.planCompleted;
            isPaused = false;
            pauseStartMs = null;
            accumulatedPausedSec = 0;
        } catch {
            errorMessage = "ثبت تکمیل حرکت ناموفق بود. دوباره تلاش کن.";
        } finally {
            pending = false;
        }
    }

    function handleNext() {
        if (planCompleted) {
            goto("/workout/complete");
        } else if (sessionCompleted) {
            goto(`/workout?completed=${sessionId}`);
        } else if (currentNextMovementId) {
            goto(`/workout/${currentNextMovementId}`);
        } else {
            goto(`/workout?completed=${sessionId}`);
        }
    }

    function handleAction() {
        if (pending) return;

        if (currentStatus === "not_started") {
            void handleStart();
        } else if (currentStatus === "in_progress") {
            void handleComplete();
        } else {
            handleNext();
        }
    }
</script>

<Drawer bind:open>
    <DrawerContent class="bg-secondary min-h-[90dvh]">
        <DrawerHeader class="text-right">
            <DrawerTitle>{movement.name}</DrawerTitle>
        </DrawerHeader>
        <div class="p-4 flex flex-col flex-1 gap-4 overflow-y-auto">
            <div class="flex flex-col">
                <h4 class="prose prose-2xl font-bold text-foreground">حرکت رو شروع کن</h4>
                <p class="prose prose-sm text-muted-foreground">
                    {`${movement.sets} ست . ${movement.reps} تکرار`}
                </p>
            </div>
            {#if readOnly}
                {#if currentStatus === "completed"}
                    <div class="p-4 flex flex-col items-center gap-0.5 counter-box">
                        <p class="prose prose-sm text-muted-foreground">{timerLabel}</p>
                        <p class="text-5xl font-bold text-foreground tabular-nums" role="timer" aria-label={timerLabel}>
                            {formatDuration(currentDuration ?? 0)}
                        </p>
                    </div>
                {:else}
                    <div class="p-4 flex flex-col items-center gap-1">
                        <p class="prose prose-sm text-muted-foreground">این حرکت در این جلسه انجام نشد</p>
                    </div>
                {/if}
            {:else}
                <div class="px-4 py-8 flex flex-col items-center gap-1 rounded-md counter-box">
                    <p class="prose prose-sm text-muted-foreground">{timerLabel}</p>
                    <h2 class="font-bold text-primary tabular-nums" role="timer" aria-label={timerLabel}>
                        {formatDuration(elapsedSec)}
                    </h2>
                </div>
                {#if justCompleted}
                    <div
                        class="rounded-lg bg-primary/10 border border-primary/20 p-4 flex flex-col items-center text-center gap-1"
                        role="status"
                        aria-live="polite"
                    >
                        <span
                            class="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center"
                            aria-hidden="true"
                        >
                            <HugeiconsIcon icon={CheckmarkBadge01Icon} size={24} />
                        </span>
                        <p class="prose font-bold text-foreground">
                            {sessionCompleted ? "جلسه تکمیل شد" : "حرکت تکمیل شد"}
                        </p>
                        <p class="prose prose-sm text-muted-foreground">
                            {sessionCompleted
                                ? "این جلسه رو با موفقیت پشت سر گذاشتی."
                                : "آفرین! یک حرکت دیگه به هدفت نزدیک‌تر شدی."}
                        </p>
                        <p class="prose prose-sm text-muted-foreground tabular-nums">
                            {`زمان ثبت‌شده: ${formatDuration(currentDuration ?? 0)}`}
                        </p>
                    </div>
                {/if}
                {#if errorMessage}
                    <p class="prose prose-sm text-destructive text-center" role="alert" aria-live="polite">
                        {errorMessage}
                    </p>
                {/if}
                <div class="w-full flex flex-col gap-4 mt-auto">
                    <p class="prose prose-sm text-muted-foreground text-right">
                        {`حرکت ${progress.index} از ${progress.total} · ${progress.completed} از ${progress.total} تکمیل شده`}
                    </p>
                    <div class="flex items-center gap-1.5 justify-center">
                        {#each Array(progress.total) as _, i (i)}
                            <div class="h-1.5 flex-1 rounded-full {i < progress.completed ? 'bg-primary' : 'bg-muted'}"></div>
                        {/each}
                    </div>
                    {#if nextMovement}
                        <div class="rounded-lg bg-secondary border p-4 flex items-center justify-between gap-2">
                            <div class="flex flex-col">
                                <p class="prose prose-sm text-muted-foreground">حرکت بعدی</p>
                                <p class="prose font-bold text-foreground">{nextMovement.name}</p>
                            </div>
                            <div class="flex flex-col items-end">
                                <p class="prose prose-sm text-muted-foreground">
                                    {nextMovement.sets} ست
                                </p>
                                <p class="prose prose-sm text-muted-foreground">
                                    {nextMovement.reps} تکرار
                                </p>
                            </div>
                        </div>
                    {/if}
                    <div class="flex items-center justify-center gap-2">
                        <Button
                            type="button"
                            size="lg"
                            class="flex-1"
                            onclick={handleAction}
                            disabled={pending}
                            aria-busy={pending}
                        >
                            {pending ? pendingLabel : buttonLabel}
                        </Button>
                        {#if currentStatus === "in_progress"}
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-lg"
                                class="shrink-0 rounded-lg"
                                onclick={handlePauseResume}
                                disabled={pending}
                                aria-label={isPaused ? "ادامه حرکت" : "توقف حرکت"}
                            >
                                {#if isPaused}
                                    <HugeiconsIcon icon={PlayIcon} size={20} />
                                {:else}
                                    <HugeiconsIcon icon={PauseIcon} size={20} />
                                {/if}
                            </Button>
                        {/if}
                    </div>
                </div>
            {/if}
        </div>
    </DrawerContent>
</Drawer>

<style>
    .counter-box {
        background: radial-gradient(ellipse at 50% 115%, #c7f65b0d, transparent 75%), #121510;
        border: 1px solid #c7f65b1a;

        h2 {
            font-size: clamp(56px, 17vw, 76px);
        }
    }
</style>
