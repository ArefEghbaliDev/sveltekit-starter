<script lang="ts">
    import { Badge, Button, Separator, Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from "@fitness/ui";
    import { Dumbbell01Icon, Restaurant01Icon, ImageIcon, Mic01Icon, ArrowLeft02Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PlanRequestDetail } from "@fitness/schema";
    import ImageViewer from "#lib/components/shared/image-viewer.svelte";

    type Props = {
        open: boolean;
        request: PlanRequestDetail | null;
    };

    let { open = $bindable(false), request }: Props = $props();

    let imageViewerOpen = $state(false);
    let imageViewerImages: string[] = $state([]);
    let imageViewerIndex = $state(0);

    function openImageViewer(images: string[], index: number) {
        imageViewerImages = images;
        imageViewerIndex = index;
        imageViewerOpen = true;
    }

    function goToPlanComposer() {
        if (!request) return;
        open = false;
        window.location.href = `/plans/create?requestId=${request.id}&traineeId=${request.traineeId}`;
    }
</script>

<Drawer bind:open>
    <DrawerContent class="data-[vaul-drawer-direction=bottom]:h-[85dvh] data-[vaul-drawer-direction=bottom]:max-h-[85dvh]">
        <DrawerHeader class="text-right">
            <DrawerTitle>جزئیات درخواست</DrawerTitle>
        </DrawerHeader>
        {#if request}
            <div class="flex flex-col gap-4 px-4 pb-6 overflow-y-auto">
                <div class="flex items-center justify-between gap-2">
                    <p class="prose text-foreground font-medium">{request.traineeName}</p>
                    <Badge variant={request.type === "workout" ? "default" : "primary"} class="gap-1">
                        <HugeiconsIcon icon={request.type === "workout" ? Dumbbell01Icon : Restaurant01Icon} size={14} />
                        {request.type === "workout" ? "برنامه تمرینی" : "برنامه غذایی"}
                    </Badge>
                </div>
                <Separator data-horizontal />
                {#if request.notes}
                    <div class="flex flex-col gap-1">
                        <p class="prose prose-sm text-muted-foreground flex items-center gap-1">
                            <HugeiconsIcon icon={ImageIcon} size={16} />
                            توضیحات ورزشکار
                        </p>
                        <p class="prose prose-sm text-foreground leading-6">{request.notes}</p>
                    </div>
                {/if}
                {#if request.audio_note_url}
                    <div class="flex flex-col gap-1">
                        <p class="prose prose-sm text-muted-foreground flex items-center gap-1">
                            <HugeiconsIcon icon={Mic01Icon} size={16} />
                            ویس ورزشکار
                        </p>
                        <audio src={request.audio_note_url} controls class="w-full"></audio>
                    </div>
                {/if}
                {#if request.images.length}
                    <div class="flex flex-col gap-1">
                        <p class="prose prose-sm text-muted-foreground flex items-center gap-1">
                            <HugeiconsIcon icon={ImageIcon} size={16} />
                            عکس‌های فیزیک
                        </p>
                        <div class="grid grid-cols-3 gap-2">
                            {#each request.images as url, index (index)}
                                <button
                                    type="button"
                                    class="aspect-square overflow-hidden rounded-md border bg-secondary active:scale-[0.98] transition-transform"
                                    onclick={() => openImageViewer(request.images, index)}
                                    aria-label={`مشاهده عکس ${index + 1}`}
                                >
                                    <img src={url} alt={`فیزیک ${index + 1}`} class="h-full w-full object-cover" loading="lazy" />
                                </button>
                            {/each}
                        </div>
                    </div>
                {/if}
            </div>
            <DrawerFooter class="border-t-0">
                <Button onclick={goToPlanComposer} size="lg" class="w-full">
                    ساخت برنامه برای این درخواست
                    <HugeiconsIcon icon={ArrowLeft02Icon} size={18} class="ml-2" />
                </Button>
            </DrawerFooter>
        {:else}
            <div class="flex flex-col items-center justify-center py-10 px-4">
                <div class="animate-pulse space-y-3 w-full max-w-xs">
                    <div class="h-4 bg-secondary/50 rounded"></div>
                    <div class="h-4 bg-secondary/50 rounded w-3/4"></div>
                    <div class="h-4 bg-secondary/50 rounded w-1/2"></div>
                </div>
            </div>
        {/if}
    </DrawerContent>
</Drawer>

<ImageViewer bind:open={imageViewerOpen} images={imageViewerImages} initialIndex={imageViewerIndex} />
