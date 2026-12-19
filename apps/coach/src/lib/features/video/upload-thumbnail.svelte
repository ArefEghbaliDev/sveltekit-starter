<script lang="ts">
    import { Button, FieldError } from "@fitness/ui";
    import { MAX_THUMBNAIL_BYTES } from "@fitness/schema";

    type Props = {
        /** Cover object key: "" | "thumbnails/<uuid>.<ext>" | "<videoId>/thumb.jpg". */
        value?: string;
        /** Movement video key, e.g. "<videoId>/video.mp4"; "" while no ready video exists. */
        videoKey?: string | null;
        /** Saved movement id, used to preview an already-saved custom cover. */
        movementId?: string | null;
    };

    let { value = $bindable(""), videoKey = "", movementId = null }: Props = $props();

    const FORMAT_ERROR = "فقط تصویر JPG، PNG یا WebP مجاز است";
    const SIZE_ERROR = `حجم تصویر باید کمتر از ${Math.round(MAX_THUMBNAIL_BYTES / 1024 / 1024)} مگابایت باشد`;
    const FALLBACK_ERROR = "بارگذاری تصویر ناموفق بود، دوباره تلاش کنید";

    let uploading = $state(false);
    let uploadedUrl = $state("");
    let error = $state("");
    let fileInput = $state<HTMLInputElement>();

    const videoId = $derived((videoKey ?? "").split("/")[0]);
    const hasVideo = $derived(!!videoId);
    const isCustom = $derived((value ?? "").startsWith("thumbnails/"));
    const previewSrc = $derived(
        uploadedUrl ||
            (isCustom && movementId ? `/api/videos/thumbnails/${movementId}` : videoId ? `/api/videos/${videoId}/thumbnail` : ""),
    );

    function pick() {
        if (uploading) return;
        fileInput?.click();
    }

    async function handleFileSelected(input: HTMLInputElement) {
        const selected = input.files?.[0];
        input.value = "";
        if (!selected) return;

        const ext = selected.name.split(".").pop()?.toLowerCase();
        const allowedExt = ["jpg", "jpeg", "png", "webp"];
        const allowedMime = ["image/jpeg", "image/png", "image/webp"];
        if (!ext || !allowedExt.includes(ext) || !allowedMime.includes(selected.type)) {
            error = FORMAT_ERROR;
            return;
        }
        if (selected.size > MAX_THUMBNAIL_BYTES) {
            error = SIZE_ERROR;
            return;
        }

        await upload(selected);
    }

    async function upload(file: File) {
        uploading = true;
        error = "";
        try {
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch("/api/videos/thumbnails", { method: "POST", body: formData });
            if (!res.ok) {
                const body = (await res.json().catch(() => null)) as { error?: string } | null;
                error = body?.error || FALLBACK_ERROR;
                return;
            }
            const data = (await res.json()) as { key: string; url: string };
            value = data.key;
            uploadedUrl = data.url;
        } catch {
            error = FALLBACK_ERROR;
        } finally {
            uploading = false;
        }
    }

    function restoreVideoCover() {
        value = `${videoId}/thumb.jpg`;
        uploadedUrl = "";
        error = "";
    }
</script>

<div class="flex flex-col gap-2" dir="rtl">
    {#if !hasVideo}
        <div
            class="rounded-lg border border-dashed border-border bg-background p-3 flex items-center gap-2 opacity-60"
            aria-disabled="true"
        >
            <span class="rounded-lg w-10 h-10 bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    ></path>
                </svg>
            </span>
            <span class="flex flex-col text-right">
                <span class="prose text-muted-foreground">انتخاب تصویر</span>
                <span class="prose prose-sm text-muted-foreground">ابتدا ویدیو را بارگذاری کنید</span>
            </span>
        </div>
    {:else if !previewSrc}
        <button
            type="button"
            onclick={pick}
            disabled={uploading}
            class="w-full rounded-lg border border-dashed border-border bg-background p-3 flex items-center gap-2 text-right disabled:opacity-60"
        >
            <span class="rounded-lg w-10 h-10 bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    ></path>
                </svg>
            </span>
            <span class="flex flex-col text-right">
                <span class="prose text-foreground">{uploading ? "در حال بارگذاری تصویر…" : "انتخاب تصویر"}</span>
                <span class="prose prose-sm text-muted-foreground">تصویری که قبل از بارگذاری ویدیو نمایش داده می‌شود</span>
            </span>
        </button>
    {:else}
        <div class="rounded-lg border border-border bg-card p-2.5 flex items-center gap-3">
            <img
                src={previewSrc}
                alt="تصویر کاور حرکت"
                class="w-20 h-20 aspect-square object-cover rounded-lg border border-border bg-muted shrink-0"
            />
            <div class="flex flex-col gap-1 min-w-0 flex-1">
                <p class="prose text-foreground font-medium">
                    {isCustom ? "تصویر کاور دلخواه" : "کاور خودکار ویدیو"}
                </p>
                <p class="prose prose-sm text-muted-foreground leading-snug">
                    {isCustom ? "تصویر انتخاب‌شده روی ویدیو نمایش داده می‌شود" : "از فریم اول ویدیو ساخته شده است"}
                </p>
                <div class="flex flex-wrap items-center gap-2">
                    <Button type="button" onclick={pick} size="sm" variant="outline" class="min-h-10" disabled={uploading}
                        >{uploading ? "در حال بارگذاری تصویر…" : "تغییر تصویر"}</Button
                    >
                    {#if isCustom && videoId}
                        <Button
                            type="button"
                            onclick={restoreVideoCover}
                            size="sm"
                            variant="ghost"
                            class="min-h-10"
                            disabled={uploading}>بازگردانی به کاور ویدیو</Button
                        >
                    {/if}
                </div>
            </div>
        </div>
    {/if}
    {#if error}
        <FieldError>{error}</FieldError>
    {/if}
    <input
        bind:this={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="hidden"
        onchange={(e) => handleFileSelected(e.currentTarget)}
    />
</div>
