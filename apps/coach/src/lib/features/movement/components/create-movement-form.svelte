<script lang="ts">
    import { goto } from "$app/navigation";
    import PageHeader from "#lib/components/shared/page-header.svelte";
    import {
        Button,
        Field,
        FieldDescription,
        FieldError,
        FieldGroup,
        FieldLabel,
        FieldSet,
        Input,
        MovementVideo,
        Textarea,
    } from "@fitness/ui";

    import { PlayIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";
    import { createMovement, getCategories, updateMovement } from "../data.remote.ts";
    import { UploadThumbnail, UploadVideo } from "../../video/index.ts";
    import type { PublicVideo } from "@fitness/schema";
    import type { CoachMovement } from "../types.ts";
    import PublicVideoPicker from "./public-video-picker.svelte";

    type Props = { initial?: CoachMovement };

    let { initial }: Props = $props();

    let name = $state("");
    let description = $state("");
    let videoUrl = $state("");
    let thumbnail = $state("");
    let movementId = $state<string | null>(null);
    let selectedCategories = $state<string[]>([]);
    let nameError = $state(false);
    let videoError = $state(false);
    let submitting = $state(false);
    let submitError = $state("");
    let videoMode = $state<"library" | "upload">("upload");
    let selectedPublicVideo = $state<PublicVideo | null>(null);
    let pickerOpen = $state(false);

    const isEdit = $derived(initial !== undefined);
    const categories = $derived(await getCategories());
    const customThumbnail = $derived(thumbnail.startsWith("thumbnails/"));

    // Sync form state when editing an existing movement
    $effect(() => {
        if (!initial) return;

        name = initial.name;
        description = initial.description ?? "";
        movementId = initial.id;
        selectedCategories = initial.categories.map((category) => category.id);

        if (initial.publicVideo) {
            videoMode = "library";
            selectedPublicVideo = initial.publicVideo;
            videoUrl = "";
            thumbnail = "";
        } else {
            videoMode = "upload";
            selectedPublicVideo = null;
            videoUrl = initial.videoUrl ?? "";
            thumbnail = initial.thumbnail ?? "";
        }
    });

    function toggleCategory(id: string) {
        if (selectedCategories.includes(id)) {
            selectedCategories = selectedCategories.filter((c) => c !== id);
        } else {
            selectedCategories = [...selectedCategories, id];
        }
    }

    function setVideoMode(mode: "library" | "upload") {
        if (videoMode === mode) return;
        videoMode = mode;
        videoError = false;

        // Only one video source may exist at a time.
        if (mode === "library") {
            videoUrl = "";
            thumbnail = "";
        } else {
            selectedPublicVideo = null;
        }
    }

    function handleSelect(video: PublicVideo) {
        selectedPublicVideo = video;
        videoError = false;
    }

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        if (submitting) return;

        nameError = !name.trim();
        videoError = videoMode === "library" ? !selectedPublicVideo : !videoUrl;
        if (nameError || videoError || selectedCategories.length === 0) return;

        submitError = "";
        submitting = true;

        const base = {
            name: name.trim(),
            description: description.trim() || null,
            categoryIds: selectedCategories,
        };
        const payload =
            videoMode === "library" && selectedPublicVideo
                ? { ...base, publicVideoId: selectedPublicVideo.id }
                : { ...base, thumbnail: thumbnail || null, videoUrl };

        try {
            if (initial) {
                await updateMovement({ id: initial.id, ...payload });
            } else {
                await createMovement(payload);
            }

            await goto("/movements");
        } catch (err) {
            console.error("movement save failed", err);
            submitError = "ذخیره حرکت ناموفق بود، دوباره تلاش کنید";
        } finally {
            submitting = false;
        }
    }
</script>

<PageHeader title={initial ? "ویرایش حرکت" : "حرکت جدید"} href={initial ? `/movements/${initial.id}` : "/movements"} />
<form class="flex flex-col gap-4 flex-1" onsubmit={submit}>
    <FieldSet class="flex-1 p-4">
        <FieldGroup>
            <Field>
                <FieldLabel required={true}>نام حرکت</FieldLabel>
                <Input type="text" placeholder="جلوبازو دمبل" bind:value={name} aria-invalid={nameError} />
                {#if nameError}
                    <FieldError>نام حرکت را بنویسید</FieldError>
                {/if}
            </Field>
            <Field>
                <FieldLabel>توضیحات</FieldLabel>
                <Textarea placeholder="نکات اجرا، ماهیچه‌های درگیر و ..." bind:value={description} class="h-40" />
            </Field>
            <Field>
                <FieldLabel required={true}>دسته‌بندی</FieldLabel>
                <div class="flex flex-wrap gap-2">
                    {#each categories as category (category.id)}
                        <button
                            type="button"
                            onclick={() => toggleCategory(category.id)}
                            class={cn(
                                "rounded-full px-3 h-8 prose prose-sm border border-border text-muted-foreground flex items-center",
                                {
                                    "bg-primary text-primary-foreground border-primary": selectedCategories.includes(category.id),
                                },
                            )}
                        >
                            {category.name}
                        </button>
                    {/each}
                </div>
                {#if selectedCategories.length === 0}
                    <FieldError>حداقل یک دسته‌بندی انتخاب کنید</FieldError>
                {:else}
                    <FieldDescription>دسته‌هایی که این حرکت به آن‌ها تعلق دارد</FieldDescription>
                {/if}
            </Field>
            <div class="py-4 border-t border-b border-border bg-secondary/20 flex flex-col gap-4 -mx-4 p-4">
                <div class="flex flex-col">
                    <div class="flex items-center justify-between">
                        <p class="prose prose-lg font-medium text-foreground">ویدیوی آموزشی</p>
                    </div>
                    <p class="prose prose-sm text-muted-foreground">
                        این ویدیو به ورزشکار آموزش می‌دهد چطور حرکت را به درستی اجرا کند
                    </p>
                </div>
                <div class="grid grid-cols-2 gap-2" role="group" aria-label="نحوه انتخاب ویدیو">
                    <button
                        type="button"
                        aria-pressed={videoMode === "library"}
                        onclick={() => setVideoMode("library")}
                        class={cn(
                            "rounded-lg border min-h-11 px-3 prose prose-sm font-medium flex items-center justify-center",
                            videoMode === "library"
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background text-muted-foreground border-border",
                        )}
                    >
                        انتخاب از کتابخانه
                    </button>
                    <button
                        type="button"
                        aria-pressed={videoMode === "upload"}
                        onclick={() => setVideoMode("upload")}
                        class={cn(
                            "rounded-lg border min-h-11 px-3 prose prose-sm font-medium flex items-center justify-center",
                            videoMode === "upload"
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background text-muted-foreground border-border",
                        )}
                    >
                        آپلود ویدیو
                    </button>
                </div>
                {#if videoMode === "library"}
                    {#if selectedPublicVideo}
                        <div class="flex flex-col gap-2">
                            <MovementVideo
                                src={selectedPublicVideo.videoUrl}
                                poster={selectedPublicVideo.thumbnailUrl}
                                label={selectedPublicVideo.name}
                            />
                            <div class="flex items-center justify-between gap-2">
                                <p class="prose text-foreground font-medium truncate">
                                    {selectedPublicVideo.name}
                                </p>
                                <Button type="button" variant="outline" size="sm" onclick={() => (pickerOpen = true)}>
                                    تغییر ویدیو
                                </Button>
                            </div>
                        </div>
                    {:else}
                        <button
                            type="button"
                            onclick={() => (pickerOpen = true)}
                            class="rounded-lg border border-dashed border-border bg-background py-6 flex flex-col items-center justify-center gap-2 w-full"
                        >
                            <span
                                class="rounded-lg w-12 h-12 bg-primary text-primary-foreground flex items-center justify-center"
                            >
                                <HugeiconsIcon icon={PlayIcon} size={22} />
                            </span>
                            <p class="prose text-foreground">انتخاب ویدیو از کتابخانه</p>
                            <p class="prose prose-xs text-muted-foreground leading-none">ویدیوهای آماده، بدون نیاز به بارگذاری</p>
                        </button>
                    {/if}
                    {#if videoError}
                        <FieldError>انتخاب ویدیو از کتابخانه الزامی است</FieldError>
                    {/if}
                {:else}
                    <UploadVideo
                        bind:value={videoUrl}
                        {movementId}
                        onChange={(key: string | null) => {
                            videoUrl = key ?? "";
                            if (key) videoError = false;
                            // Thumbnail object key mirrors the video key in the same {videoId}/ folder.
                            if (!customThumbnail) thumbnail = key ? key.replace(/\/video\.mp4$/, "/thumb.jpg") : "";
                        }}
                    />
                    {#if videoError}
                        <FieldError>بارگذاری ویدیو حرکت الزامی است</FieldError>
                    {/if}
                {/if}
            </div>
            {#if videoMode === "upload"}
                <Field>
                    <FieldLabel>تصویر کاور حرکت</FieldLabel>
                    <UploadThumbnail bind:value={thumbnail} videoKey={videoUrl} movementId={initial?.id ?? null} />
                    <FieldDescription
                        >کاور به‌صورت خودکار از فریم اول ویدیو ساخته می‌شود. می‌توانید تصویر دلخواه بارگذاری کنید.</FieldDescription
                    >
                </Field>
            {/if}
        </FieldGroup>
    </FieldSet>
    <div class="p-4 sticky bottom-0 mt-auto w-full bg-secondary/20 backdrop-blur flex flex-col gap-2">
        {#if submitError}
            <FieldError>{submitError}</FieldError>
        {/if}
        <Button type="submit" class="w-full" disabled={submitting}>
            {submitting ? "در حال ذخیره…" : isEdit ? "ذخیره تغییرات" : "ساخت"}
        </Button>
    </div>
</form>
<PublicVideoPicker bind:open={pickerOpen} selectedId={selectedPublicVideo?.id ?? null} onSelect={handleSelect} />
