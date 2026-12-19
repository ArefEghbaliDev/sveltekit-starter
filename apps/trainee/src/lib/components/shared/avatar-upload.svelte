<script lang="ts">
    import { Camera01Icon, Loading03Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Avatar, AvatarFallback, AvatarImage } from "@fitness/ui";
    import { AVATAR_MIME_TYPES, MAX_AVATAR_BYTES } from "@fitness/schema";
    import { authClient } from "#lib/auth-client.ts";

    type Props = {
        src?: string | null;
        name: string;
        size?: "sm" | "md" | "lg";
        ariaLabel?: string;
        onuploaded?: (url: string) => void | Promise<void>;
    };

    let { src = null, name, size = "md", ariaLabel = "تغییر عکس پروفایل", onuploaded }: Props = $props();

    const sizeClass = {
        sm: "w-10 h-10",
        md: "w-14 h-14",
        lg: "w-24 h-24",
    } as const;

    let preview = $state<string | null>(src ?? null);
    let uploading = $state(false);
    let error = $state("");
    let success = $state(false);
    let fileInput = $state<HTMLInputElement>();

    // Keep the preview in sync when the parent query refreshes.
    $effect(() => {
        if (!uploading) preview = src ?? null;
    });

    function pick() {
        if (uploading) return;
        fileInput?.click();
    }

    async function handleFileSelected(input: HTMLInputElement) {
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;

        const allowedExtensions = ["jpg", "jpeg", "png", "webp"];
        const extension = file.name.split(".").pop()?.toLowerCase();
        const allowedMime = AVATAR_MIME_TYPES as readonly string[];

        if (!allowedMime.includes(file.type) && !allowedExtensions.includes(extension ?? "")) {
            error = "فقط تصویر JPG، PNG یا WebP مجاز است";
            return;
        }

        // Allow larger originals so phone photos can be downscaled first.
        if (file.size > 15 * 1024 * 1024) {
            error = "حجم عکس انتخاب‌شده بیش از حد مجاز است";
            return;
        }

        await upload(file);
    }

    async function upload(file: File) {
        uploading = true;
        error = "";
        success = false;

        try {
            const prepared = await prepareAvatar(file);
            if (prepared.size > MAX_AVATAR_BYTES) {
                error = "حجم عکس باید کمتر از ۵ مگابایت باشد";
                return;
            }

            const body = new FormData();
            body.append("file", prepared);

            const response = await fetch("/api/avatar", { method: "POST", body });
            const data = (await response.json().catch(() => null)) as {
                url?: string;
                error?: string;
            } | null;

            if (!response.ok || !data?.url) {
                error = data?.error ?? "بارگذاری عکس ناموفق بود، دوباره تلاش کن";
                return;
            }

            preview = data.url;

            // The server already persisted user.image. Syncing the auth session
            // is best-effort and must not turn a successful upload into an error.
            try {
                await authClient.updateUser({ image: data.url });
            } catch (err) {
                console.warn("failed to sync avatar into auth session", err);
            }

            success = true;
            await onuploaded?.(data.url);
        } catch (err) {
            console.error("avatar upload failed", err);
            error = "بارگذاری عکس ناموفق بود، دوباره تلاش کن";
        } finally {
            uploading = false;
        }
    }

    async function prepareAvatar(file: File): Promise<File> {
        if (!("createImageBitmap" in window)) return file;

        let bitmap: ImageBitmap | null = null;

        try {
            bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
            const side = Math.min(bitmap.width, bitmap.height);
            const target = Math.min(512, side);

            const canvas = document.createElement("canvas");
            canvas.width = target;
            canvas.height = target;

            const context = canvas.getContext("2d");
            if (!context) return file;

            const sourceX = (bitmap.width - side) / 2;
            const sourceY = (bitmap.height - side) / 2;
            context.drawImage(bitmap, sourceX, sourceY, side, side, 0, 0, target, target);

            const blob = await new Promise<Blob | null>((resolve) => {
                canvas.toBlob(resolve, "image/webp", 0.85);
            });

            if (!blob) return file;

            const extension = blob.type === "image/png" ? "png" : blob.type === "image/jpeg" ? "jpg" : "webp";

            return new File([blob], `avatar.${extension}`, {
                type: blob.type || "image/webp",
            });
        } catch {
            // Fall back to the original file. The server still validates the bytes.
            return file;
        } finally {
            bitmap?.close();
        }
    }
</script>

<div class="flex flex-col items-center gap-2">
    <button
        type="button"
        class="relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label={ariaLabel}
        aria-busy={uploading}
        disabled={uploading}
        onclick={pick}
    >
        <Avatar class={sizeClass[size]}>
            <AvatarImage src={preview ?? undefined} alt={name} />
            <AvatarFallback>{name.trim().slice(0, 1) || "؟"}</AvatarFallback>
        </Avatar>
        <span
            class="absolute -bottom-0.5 -end-0.5 rounded-full bg-primary text-primary-foreground p-1.5 ring-2 ring-background"
            aria-hidden="true"
        >
            <HugeiconsIcon icon={Camera01Icon} size={14} />
        </span>
        {#if uploading}
            <span class="absolute inset-0 rounded-full bg-background/70 flex items-center justify-center" aria-hidden="true">
                <HugeiconsIcon icon={Loading03Icon} size={20} class="animate-spin text-primary" />
            </span>
        {/if}
    </button>

    <input
        bind:this={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="hidden"
        onchange={(event) => handleFileSelected(event.currentTarget)}
    />

    {#if error}
        <p class="prose prose-sm text-destructive text-center" role="alert">{error}</p>
    {/if}
    <p class="sr-only" aria-live="polite">{success ? "عکس پروفایل به‌روز شد" : ""}</p>
</div>
