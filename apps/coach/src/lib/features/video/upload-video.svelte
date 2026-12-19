<script lang="ts">
    import { Button } from "@fitness/ui";
    import { Progress } from "@fitness/ui";
    import { MAX_VIDEO_BYTES } from "@fitness/schema";
    import { presignVideoUpload } from "./data.remote.ts";

    type Phase = "idle" | "uploading" | "processing" | "ready" | "failed";
    type VideoStatus = "pending" | "processing" | "ready" | "failed";

    type Props = {
        /** Current stored object key, e.g. "{videoId}/video.mp4", or null. */
        value?: string | null;
        /** Called with the new object key (or null to remove). */
        onChange?: (key: string | null) => void;
        /** Movement id to attach the upload to (optional). */
        movementId?: string | null;
    };

    let { value = $bindable(), onChange, movementId }: Props = $props();

    let phase = $state<Phase>(value ? "processing" : "idle");
    let serverStatus = $state<VideoStatus | null>(value ? "processing" : null);
    let progress = $state(0);
    let error = $state("");
    /** Kept for retrying a failed processing job without re-uploading the file. */
    let videoId = $state("");
    let file: File | null = $state(null);
    let localUrl = $state("");
    let localPlayable = $state(true);
    let fileInput = $state<HTMLInputElement>();

    const videoKey = $derived(value ?? null);
    const hasVideo = $derived(!!videoKey);
    const uploadedVideoId = $derived(videoKey?.split("/")[0] ?? "");
    const streamSrc = $derived(uploadedVideoId ? `/api/videos/${uploadedVideoId}/stream` : "");
    /** Local file first so the preview is instant; the processed MP4 only as a codec fallback. */
    const previewSrc = $derived(localUrl && localPlayable ? localUrl : serverStatus === "ready" ? streamSrc : "");
    const isUploading = $derived(phase === "uploading");

    let watchToken = 0;

    // One watcher per video id. The token stops the previous loop when the value changes
    // or the component unmounts, so polling never survives the page it belongs to.
    $effect(() => {
        const id = uploadedVideoId;
        if (!id) return;

        phase = "processing";
        const token = ++watchToken;
        void watch(id, token);

        return () => {
            if (watchToken === token) watchToken++;
        };
    });

    // Blob URLs pin the whole file in memory; release the previous one on replace/unmount.
    $effect(() => {
        const url = localUrl;
        return () => {
            if (url) URL.revokeObjectURL(url);
        };
    });

    /** Remote functions can reject with a serialized error object, not an Error. */
    function messageFrom(err: unknown, fallback: string): string {
        if (typeof err === "string" && err) return err;
        if (err && typeof err === "object") {
            const record = err as Record<string, unknown>;
            const body = record.body as Record<string, unknown> | undefined;
            const nested = record.error as Record<string, unknown> | undefined;
            for (const candidate of [record.message, body?.message, nested?.message]) {
                if (typeof candidate === "string" && candidate) return candidate;
            }
        }
        return fallback;
    }

    function sleep(ms: number) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function applyStatus(data: { status: VideoStatus; error?: string }): "terminal" | "continue" {
        serverStatus = data.status;

        if (data.status === "ready") {
            phase = "ready";
            error = "";
            return "terminal";
        }

        if (data.status === "failed") {
            phase = "failed";
            error = data.error || "خطا در پردازش ویدیو";
            // An unwatchable key must never reach the movement form.
            if (value) {
                value = null;
                onChange?.(null);
            }
            return "terminal";
        }

        // "pending" means the job is still waiting in the worker queue.
        phase = "processing";
        return "continue";
    }

    async function watch(id: string, token: number) {
        let delay = 2000;

        while (watchToken === token) {
            try {
                const res = await fetch(`/api/videos/${id}/status`);
                if (watchToken !== token) return;
                if (res.ok) {
                    const data = (await res.json()) as { status: VideoStatus; error?: string };
                    if (applyStatus(data) === "terminal") return;
                }
            } catch {
                // transient network hiccup: keep polling
            }
            await sleep(delay);
            delay = Math.min(delay * 1.5, 8000);
        }
    }

    function reset() {
        phase = "idle";
        serverStatus = null;
        progress = 0;
        error = "";
        videoId = "";
        file = null;
        localUrl = "";
        localPlayable = true;
    }

    async function handleFileSelected(input: HTMLInputElement) {
        const selected = input.files?.[0];
        input.value = "";
        if (!selected || isUploading) return;

        const ext = selected.name.split(".").pop()?.toLowerCase();
        const allowedExt = ["mp4", "webm", "mov"];
        const allowedMime = ["video/mp4", "video/webm", "video/quicktime"];
        if (!ext || !allowedExt.includes(ext)) {
            error = "فرمت فایل پشتیبانی نمی‌شود (mp4, webm, mov)";
            return;
        }
        if (!allowedMime.includes(selected.type)) {
            error = "فرمت ویدیو معتبر نیست";
            return;
        }
        if (selected.size > MAX_VIDEO_BYTES) {
            error = `حجم ویدیو بیش از ${Math.round(MAX_VIDEO_BYTES / 1024 / 1024)} مگابایت است`;
            return;
        }

        file = selected;
        localPlayable = true;
        localUrl = URL.createObjectURL(selected);
        error = "";
        await upload(selected);
    }

    async function upload(current: File) {
        const ext = current.name.split(".").pop()!.toLowerCase() as "mp4" | "webm" | "mov";
        const mimeType = current.type as "video/mp4" | "video/webm" | "video/quicktime";

        // A replacement is in flight: drop the previous key so a stale one cannot be saved.
        if (value) {
            value = null;
            onChange?.(null);
        }

        phase = "uploading";
        progress = 0;
        error = "";
        serverStatus = null;
        videoId = "";

        let presigned: Awaited<ReturnType<typeof presignVideoUpload>>;
        try {
            presigned = await presignVideoUpload({
                movementId: movementId ?? undefined,
                mimeType,
                extension: ext,
            });
        } catch (err) {
            console.error("presignVideoUpload failed", err);
            phase = "failed";
            error = messageFrom(err, "خطا در شروع بارگذاری");
            return;
        }

        const formData = new FormData();
        for (const [k, v] of Object.entries(presigned.fields)) formData.append(k, v);
        formData.append("file", current);

        try {
            await new Promise<void>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.upload.addEventListener("progress", (e) => {
                    if (e.lengthComputable) progress = Math.round((e.loaded / e.total) * 100);
                });
                xhr.addEventListener("load", () => {
                    if (xhr.status >= 200 && xhr.status < 300) resolve();
                    else {
                        reject(new Error(`بارگذاری ویدیو ناموفق بود (${xhr.status} ${xhr.statusText})`));
                    }
                });
                xhr.addEventListener("error", () => reject(new Error("اتصال به Storage قطع شد")));
                xhr.addEventListener("abort", () => reject(new Error("بارگذاری لغو شد")));
                xhr.open("POST", presigned.url);
                xhr.send(formData);
            });
        } catch (err) {
            console.error("video upload failed", err);
            phase = "failed";
            error = messageFrom(err, "بارگذاری ویدیو ناموفق بود");
            return;
        }

        // Confirm the upload landed so the worker can pick it up.
        try {
            const complete = await fetch(`/api/videos/${presigned.videoId}/complete`, {
                method: "POST",
            });
            if (!complete.ok) throw new Error("تأیید بارگذاری ناموفق بود");
        } catch (err) {
            console.error("video upload confirmation failed", err);
            phase = "failed";
            error = messageFrom(err, "خطا در تأیید بارگذاری");
            return;
        }

        // The object exists now, so the movement is saveable while transcoding continues.
        videoId = presigned.videoId;
        serverStatus = "pending";
        phase = "processing";
        progress = 100;
        file = null;
        value = `${videoId}/video.mp4`;
        onChange?.(value);
    }

    async function requeue(id: string) {
        error = "";
        serverStatus = "pending";
        phase = "processing";
        try {
            const res = await fetch(`/api/videos/${id}/complete`, { method: "POST" });
            if (!res.ok) throw new Error();
            value = `${id}/video.mp4`;
            onChange?.(value);
        } catch {
            phase = "failed";
            error = "تلاش دوباره ناموفق بود";
        }
    }

    function retry() {
        if (videoId) void requeue(videoId);
        else if (file) void upload(file);
    }

    async function removeVideo() {
        if (!videoKey) return;
        try {
            await fetch(`/api/videos/${videoKey.split("/")[0]}`, { method: "DELETE" });
        } catch {
            /* best effort */
        }
        reset();
        value = null;
        onChange?.(null);
    }
</script>

<div class="space-y-3" dir="rtl">
    {#if phase === "failed"}
        <div
            class="bg-destructive/10 border border-destructive/50 rounded-lg p-3 flex flex-wrap items-center gap-3 text-destructive"
        >
            <p class="prose text-destructive font-medium flex-1">
                {error || "خطا در بارگذاری ویدیو"}
            </p>
            <Button type="button" onclick={retry} size="sm">تلاش دوباره</Button>
            <Button type="button" onclick={() => fileInput?.click()} size="sm" variant="outline">تغییر ویدیو</Button>
            {#if !hasVideo}
                <Button type="button" onclick={reset} size="sm" variant="ghost">لغو</Button>
            {/if}
        </div>
    {:else if previewSrc}
        <div class="space-y-3">
            <div class="relative rounded-lg border border-border bg-black aspect-video overflow-hidden">
                <video
                    src={previewSrc}
                    controls
                    playsinline
                    muted
                    preload="metadata"
                    aria-label="پیش‌نمایش ویدیوی حرکت"
                    class="w-full h-full object-contain"
                    onerror={() => (localPlayable = false)}
                >
                    <track kind="captions" />
                </video>
                {#if isUploading}
                    <div class="absolute inset-0 bg-black/70 flex flex-col justify-end gap-2 p-4">
                        <p class="prose prose-sm text-white font-medium">
                            در حال بارگذاری ویدیو… {progress}٪
                        </p>
                        <Progress value={progress} class="w-full" />
                    </div>
                {/if}
            </div>
            <div class="bg-card border border-border rounded-lg p-3 flex flex-wrap items-center gap-3">
                {#if isUploading}
                    <p class="prose text-foreground font-medium flex-1">در حال بارگذاری ویدیو…</p>
                {:else if phase === "processing"}
                    <p class="prose text-foreground font-medium flex-1" role="status" aria-live="polite">
                        {serverStatus === "pending" ? "ویدیو در صف پردازش است" : "ویدیو در حال پردازش است…"}
                    </p>
                    <Progress class="w-20" />
                {:else}
                    <p class="prose text-foreground font-medium flex-1" role="status" aria-live="polite">ویدیو آماده است</p>
                {/if}
                <Button type="button" onclick={() => fileInput?.click()} size="sm" variant="outline" disabled={isUploading}
                    >تغییر ویدیو</Button
                >
                <Button type="button" onclick={removeVideo} size="sm" variant="outline" disabled={isUploading}>حذف</Button>
            </div>
        </div>
    {:else if isUploading}
        <div class="bg-card border border-border rounded-lg p-4 shadow-sm">
            <p class="prose text-foreground font-medium mb-1">در حال بارگذاری ویدیو…</p>
            <Progress value={progress} class="w-full" />
            <p class="prose prose-xs text-muted-foreground text-right mt-2">{progress}٪</p>
        </div>
    {:else if phase === "processing"}
        <div class="bg-card border border-border rounded-lg p-4 flex flex-col gap-2 shadow-sm">
            <div class="flex items-center gap-3">
                <p class="prose text-foreground font-medium" role="status" aria-live="polite">
                    {serverStatus === "pending" ? "ویدیو در صف پردازش است" : "ویدیو در حال پردازش است…"}
                </p>
                <Progress class="w-24" />
            </div>
            <p class="prose prose-sm text-muted-foreground">
                می‌توانید حرکت را ذخیره کنید؛ ویدیو پس از آماده شدن در دسترس خواهد بود.
            </p>
            <div class="flex items-center gap-2">
                <Button type="button" onclick={() => fileInput?.click()} size="sm" variant="outline">تغییر ویدیو</Button>
                <Button type="button" onclick={removeVideo} size="sm" variant="outline">حذف</Button>
            </div>
        </div>
    {:else}
        <button
            type="button"
            onclick={() => fileInput?.click()}
            class="rounded-lg border border-dashed border-border bg-background py-6 flex flex-col items-center justify-center gap-2 w-full"
        >
            <span class="rounded-lg w-12 h-12 bg-primary text-primary-foreground flex items-center justify-center">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                    ></path>
                </svg>
            </span>
            <p class="prose text-foreground">انتخاب ویدیو</p>
            <p class="prose prose-xs text-muted-foreground leading-none">بهترین حالت بین ۲۰ تا ۴۰ ثانیه</p>
            <p class="prose prose-xs text-muted-foreground leading-none">حجم حداکثر 100 مگابایت</p>
        </button>
    {/if}

    {#if error && phase !== "failed"}
        <p class="prose prose-sm text-destructive" role="alert">{error}</p>
    {/if}

    <input
        bind:this={fileInput}
        type="file"
        accept="video/*"
        class="hidden"
        disabled={isUploading}
        onchange={(e) => handleFileSelected(e.currentTarget)}
    />
</div>
