<script lang="ts">
    import { onMount } from "svelte";
    import { PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Button } from "@fitness/ui";
    import { cn } from "cn";
    import { formatDuration } from "#ui/utils.ts";

    type Props = {
        src: string;
        poster?: string | null;
        label: string;
        className?: string;
        /** Fired each time playback reaches the end, including on every loop. */
        onEnded?: () => void;
    };
    type Player = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

    let { src, poster, label, className, onEnded }: Props = $props();

    const SPEEDS: readonly number[] = [0.5, 1, 1.5];
    const faNumber = new Intl.NumberFormat("fa-IR");
    const HIDE_CONTROLS_MS = 2500;
    const SPINNER_DELAY_MS = 300;
    const LOOP_RESTART_WINDOW_S = 1;
    const HAVE_METADATA = 1;
    const HAVE_FUTURE_DATA = 3;

    // DOM refs
    let container = $state<HTMLDivElement>();
    let video = $state<Player>();
    let seekBar = $state<HTMLDivElement>();
    let fullscreenElement = $state<Element | null>(null);

    // Mirrored from <video> via bind:
    let currentTime = $state(0);
    let duration = $state(0);
    let paused = $state(true);
    let ended = $state(false);
    let readyState = $state(0);
    let buffered = $state<{ start: number; end: number }[]>([]);
    let videoWidth = $state(0);
    let videoHeight = $state(0);
    let speed = $state(1);

    // Genuinely local state
    let loop = $state(true);
    let failed = $state(false);
    let dragRatio = $state<number | null>(null);
    let awake = $state(true);
    let spinnerVisible = $state(false);
    let fullscreenSupported = $state(false);
    let hasFiredEnd = $state(false);

    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    // Last currentTime seen by the onEnded effect, to tell a loop restart from a seek.
    let lastTime = 0;

    // Derived
    const loaded = $derived(readyState >= HAVE_METADATA);
    const buffering = $derived(!failed && !paused && readyState < HAVE_FUTURE_DATA);
    const dragging = $derived(dragRatio !== null);
    const durationKnown = $derived(Number.isFinite(duration) && duration > 0);
    const progress = $derived(durationKnown ? Math.min(currentTime / duration, 1) : 0);
    const bufferedRatio = $derived(durationKnown ? Math.min((buffered.at(-1)?.end ?? 0) / duration, 1) : 0);
    const displayRatio = $derived(dragRatio ?? progress);
    const displaySeconds = $derived(dragRatio !== null ? dragRatio * duration : currentTime);
    const isFullscreen = $derived(fullscreenElement !== null && fullscreenElement === container);
    const controlsVisible = $derived(failed || !loaded || paused || dragging || awake);
    const toggleLabel = $derived(!paused ? "توقف ویدیو" : ended ? "پخش دوباره ویدیو" : "پخش ویدیو");

    /** Fire onEnded once each time playback completes (robust to looping). */
    $effect(() => {
        // With looping on, the browser restarts the video without ever reporting currentTime === duration,
        // so jumping backwards from the last second counts as reaching the end.
        const restarted = loop && durationKnown && currentTime < lastTime && lastTime >= duration - LOOP_RESTART_WINDOW_S;
        lastTime = currentTime;
        if (durationKnown && (progress >= 1 || restarted)) {
            if (!hasFiredEnd) {
                hasFiredEnd = true;
                onEnded?.();
            }
        } else {
            hasFiredEnd = false;
        }
    });

    // A new source starts clean: no leftover error, and nothing to compare a loop restart against.
    $effect(() => {
        void src;
        failed = false;
        lastTime = 0;
    });

    // Spinner only appears if buffering lasts longer than the delay
    $effect(() => {
        if (!buffering) {
            spinnerVisible = false;
            return;
        }
        const timer = setTimeout(() => (spinnerVisible = true), SPINNER_DELAY_MS);
        return () => clearTimeout(timer);
    });

    onMount(() => {
        fullscreenSupported = document.fullscreenEnabled || typeof video?.webkitEnterFullscreen === "function";
        return () => clearTimeout(hideTimer);
    });

    function wake() {
        awake = true;
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            if (container?.contains(document.activeElement)) return;
            awake = false;
        }, HIDE_CONTROLS_MS);
    }

    function togglePlay() {
        if (!video || failed) return;
        // play() on an ended video restarts it, so no manual reset is needed
        if (video.paused) video.play().catch(() => {});
        else video.pause();
    }

    function handleSurfaceClick() {
        if (!controlsVisible) wake();
        else togglePlay();
    }

    function seekTo(seconds: number) {
        if (!durationKnown) return;
        // Stop a hair before the end so loop/ended never fires on a seek.
        currentTime = Math.min(Math.max(seconds, 0), Math.max(0, duration - 0.1));
        // Tell the onEnded effect where we are, so the jump is not taken for a loop restart.
        lastTime = currentTime;
    }

    function ratioFromPointer(event: PointerEvent) {
        if (!seekBar) return 0;
        const rect = seekBar.getBoundingClientRect();
        if (rect.width === 0) return 0;
        return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    }

    function handleSeekPointerDown(event: PointerEvent) {
        if (!durationKnown) return;
        event.preventDefault();
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        dragRatio = ratioFromPointer(event);
        wake();
    }

    function handleSeekPointerMove(event: PointerEvent) {
        if (dragRatio !== null) dragRatio = ratioFromPointer(event);
    }

    function commitSeek() {
        if (dragRatio === null) return;
        const target = dragRatio * duration;
        dragRatio = null;
        seekTo(target);
    }

    function handleSeekKeydown(event: KeyboardEvent) {
        const steps: Record<string, number> = {
            ArrowLeft: currentTime - 5,
            ArrowRight: currentTime + 5,
            PageDown: currentTime - 10,
            PageUp: currentTime + 10,
            Home: 0,
            End: duration,
        };
        const next = steps[event.key];
        if (next === undefined) return;
        event.preventDefault();
        seekTo(next);
        wake();
    }

    function cycleSpeed() {
        speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    }

    async function toggleFullscreen() {
        try {
            if (document.fullscreenElement) return await document.exitFullscreen();
            if (container?.requestFullscreen) return await container.requestFullscreen();
            video?.webkitEnterFullscreen?.();
        } catch {
            // Fullscreen can be blocked by the browser; keep the inline player.
        }
    }

    function retryPlayback() {
        failed = false;
        video?.load();
    }

    const formatTime = (v: number) => (Number.isFinite(v) && v > 0 ? formatDuration(v) : "00:00");
    const formatTotal = (v: number) => (Number.isFinite(v) && v > 0 ? formatDuration(v) : "--:--");
</script>

<svelte:document bind:fullscreenElement />

<div
    bind:this={container}
    class={cn("player relative w-full aspect-3/4 overflow-hidden rounded-lg border border-border bg-black shadow-sm", className)}
    role="group"
    aria-label={label}
>
    <video
        bind:this={video}
        bind:currentTime
        bind:duration
        bind:paused
        bind:ended
        bind:readyState
        bind:buffered
        bind:videoWidth
        bind:videoHeight
        bind:playbackRate={speed}
        {src}
        poster={poster ?? undefined}
        preload="metadata"
        playsinline
        {loop}
        aria-label={label}
        class="absolute inset-0 h-full w-full object-contain aspect-video"
        onplaying={wake}
        onerror={() => (failed = true)}
    >
        <track kind="captions" />
    </video>

    {#if !failed}
        <button
            type="button"
            class="absolute inset-0 z-1 rounded-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset focus-visible:outline-none"
            aria-label={toggleLabel}
            onclick={handleSurfaceClick}
        ></button>
    {/if}

    {#if paused && !failed}
        <div class="pointer-events-none absolute inset-0 z-2 flex flex-col items-center justify-center gap-2">
            <span
                class="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-black/25"
            >
                <HugeiconsIcon icon={PlayIcon} size={30} />
            </span>
            {#if ended}
                <span class="prose prose-sm font-medium text-white/85">پخش دوباره</span>
            {/if}
        </div>
    {/if}
    {#if spinnerVisible}
        <div class="pointer-events-none absolute inset-0 z-3 flex items-center justify-center" role="status">
            <span
                class="size-10 animate-spin rounded-full border-2 border-white/25 border-t-primary motion-reduce:animate-none"
                aria-hidden="true"
            ></span>
            <span class="sr-only">در حال بارگذاری ویدیو</span>
        </div>
    {/if}

    {#if failed}
        <div
            class="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 bg-background/90 px-6 text-center backdrop-blur"
            role="alert"
        >
            <p class="prose font-medium text-foreground">پخش ویدیو ممکن نشد</p>
            <p class="prose prose-sm text-muted-foreground">اتصال را بررسی کن و دوباره تلاش کن.</p>
            <Button type="button" size="sm" variant="outline" class="mt-2" onclick={retryPlayback}>تلاش دوباره</Button>
        </div>
    {/if}
    <div
        class={cn(
            "absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1 bg-linear-to-t from-black/90 via-black/50 to-transparent px-3 pt-6 pb-2",
            "transition-opacity duration-200 motion-reduce:transition-none",
            controlsVisible ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        inert={!controlsVisible}
    >
        <div dir="ltr" class="flex items-center gap-2">
            <span class="w-10 shrink-0 text-[11px] text-white/70 tabular-nums">
                {formatTime(displaySeconds)}
            </span>
            <div
                class="relative flex h-8 flex-1 touch-none items-center px-1.75 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                role="slider"
                tabindex="0"
                aria-label="نوار زمان ویدیو"
                aria-valuemin={0}
                aria-valuemax={durationKnown ? Math.round(duration) : 0}
                aria-valuenow={durationKnown ? Math.round(displaySeconds) : 0}
                aria-valuetext={durationKnown
                    ? `${formatTime(displaySeconds)} از ${formatDuration(duration)}`
                    : "زمان ویدیو نامشخص است"}
                aria-disabled={!durationKnown}
                onpointerdown={handleSeekPointerDown}
                onpointermove={handleSeekPointerMove}
                onpointerup={commitSeek}
                onpointercancel={() => (dragRatio = null)}
                onkeydown={handleSeekKeydown}
            >
                <div bind:this={seekBar} class="relative h-1 w-full rounded-full bg-white/15">
                    <div
                        class="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-white/30"
                        style:transform={`scaleX(${bufferedRatio})`}
                    ></div>
                    <div
                        class="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-primary"
                        style:transform={`scaleX(${displayRatio})`}
                    ></div>
                    <span
                        class={cn(
                            "absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-black/40 transition-transform",
                            dragging ? "scale-125" : "scale-100",
                        )}
                        style:left={`${displayRatio * 100}%`}
                        aria-hidden="true"
                    ></span>
                    {#if dragging}
                        <span
                            class="absolute -top-7 -translate-x-1/2 rounded-full bg-black/85 px-2 py-0.5 text-[11px] text-white tabular-nums"
                            style:left={`${displayRatio * 100}%`}
                        >
                            {formatTime(displaySeconds)}
                        </span>
                    {/if}
                </div>
            </div>
            <span class="w-10 shrink-0 text-right text-[11px] text-white/70 tabular-nums">
                {formatTotal(duration)}
            </span>
        </div>
        <div class="flex items-center justify-between">
            <button
                type="button"
                class="flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                aria-label={toggleLabel}
                onclick={togglePlay}
            >
                {#if paused}
                    <HugeiconsIcon icon={PlayIcon} size={24} />
                {:else}
                    <HugeiconsIcon icon={PauseIcon} size={24} />
                {/if}
            </button>
            <div class="flex items-center gap-1.5">
                <button
                    type="button"
                    class={cn(
                        "flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                        loop
                            ? "border-primary/30 bg-primary/20 text-primary"
                            : "border-transparent bg-white/10 text-white/90 hover:bg-white/15",
                    )}
                    aria-pressed={loop}
                    onclick={() => (loop = !loop)}
                >
                    تکرار
                </button>
                <button
                    type="button"
                    class="flex h-8 items-center rounded-full border border-transparent bg-white/10 px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                    aria-label={`سرعت پخش ${faNumber.format(speed)} برابر، برای تغییر ضربه بزن`}
                    onclick={cycleSpeed}
                >
                    {faNumber.format(speed)}×
                </button>
                {#if fullscreenSupported}
                    <button
                        type="button"
                        class="flex h-8 items-center rounded-full border border-transparent bg-white/10 px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                        aria-label={isFullscreen ? "خروج از تمام‌صفحه" : "نمایش تمام‌صفحه"}
                        onclick={toggleFullscreen}
                    >
                        {isFullscreen ? "خروج" : "تمام‌صفحه"}
                    </button>
                {/if}
            </div>
        </div>
    </div>
</div>

<style>
    .player:fullscreen {
        width: 100%;
        height: 100%;
        max-height: none;
        border: 0;
        border-radius: 0;
    }

    .player::backdrop {
        background: black;
    }
</style>
