<script lang="ts">
    import { cn } from "cn";
    import { Badge } from "../ui/badge/index.ts";
    import VideoPlayer from "../video-player/video-player.svelte";
    import { getCachedVideo, setCachedVideo } from "../../lib/video-cache.ts";

    export type MovementVideoProps = {
        /** Stream route, e.g. `/api/videos/${videoId}/stream`. Omit / empty to show the fallback. */
        src?: string;
        /** Poster image URL shown before playback (e.g. a presigned thumbnail URL). */
        poster?: string;
        /** Accessible label for the video. */
        label?: string;
        className?: string;
    };

    let { src, poster, label = "ویدیوی حرکتی", className }: MovementVideoProps = $props();

    const hasVideo = $derived(Boolean(src?.trim()));

    let cached = $state(false);
    let cachedUrl = $state<string | null>(null);
    // Stream URL whose download is in flight, so looping playback doesn't start it again.
    let pendingUrl: string | null = null;

    // Runs again whenever src changes, so each video starts uncached.
    $effect(() => {
        const url = hasVideo ? src! : null;
        cached = false;
        cachedUrl = null;
        let stale = false;
        if (url) {
            (async () => {
                const blob = await getCachedVideo(url);
                if (!stale && blob) {
                    cachedUrl = URL.createObjectURL(blob);
                    cached = true;
                }
            })();
        }
        return () => {
            // src changed or the component unmounted while the lookup was running.
            stale = true;
            if (cachedUrl) URL.revokeObjectURL(cachedUrl);
        };
    });

    async function handleEnded() {
        if (!hasVideo || cached || pendingUrl === src) return;
        const url = src!;
        pendingUrl = url;
        try {
            const res = await fetch(url);
            if (!res.ok) return;
            const blob = await res.blob();
            await setCachedVideo(url, blob);
            if (src === url) cached = true;
        } catch {
            // best-effort cache; streaming remains available
        } finally {
            if (pendingUrl === url) pendingUrl = null;
        }
    }
</script>

{#if hasVideo}
    <div class={cn("relative rounded-lg bg-background overflow-hidden shadow-sm aspect-3/4 w-full", className)}>
        {#if cached}
            <Badge class="absolute top-2 left-2 z-20" variant="outline">ذخیره شده</Badge>
        {/if}
        <VideoPlayer src={cachedUrl ?? src!} {poster} {label} onEnded={handleEnded} />
    </div>
{:else}
    <div
        class="rounded-lg bg-muted border border-dashed border-border flex flex-col items-center justify-center py-10 aspect-3/4 w-full"
    >
        <p class="prose prose-sm text-muted-foreground text-center">
            {label} ثبت نشده است
        </p>
    </div>
{/if}
