<script lang="ts">
    import { onMount, onDestroy } from "svelte";
    import { XIcon, ChevronLeftIcon, ChevronRightIcon, ZoomInIcon, ZoomOutIcon, RotateCcwIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { Drawer, DrawerContent } from "@fitness/ui";
    import { cn } from "cn";

    type Props = {
        open: boolean;
        images: string[];
        initialIndex: number;
    };

    let { open = $bindable(false), images, initialIndex }: Props = $props();

    let currentIndex = $state(0);
    let scale = $state(1);
    let translateX = $state(0);
    let translateY = $state(0);
    let isDragging = $state(false);
    let startX = 0;
    let startY = 0;
    let startTranslateX = 0;
    let startTranslateY = 0;
    let touchStartDistance = 0;
    let touchStartScale = 1;

    $effect(() => {
        currentIndex = initialIndex;
        resetTransform();
    });

    $effect(() => {
        if (!open) {
            resetTransform();
        }
    });

    function resetTransform() {
        scale = 1;
        translateX = 0;
        translateY = 0;
    }

    function goToPrevious() {
        if (currentIndex > 0) {
            currentIndex--;
            resetTransform();
        }
    }

    function goToNext() {
        if (currentIndex < images.length - 1) {
            currentIndex++;
            resetTransform();
        }
    }

    function zoomIn() {
        scale = Math.min(scale * 1.5, 5);
    }

    function zoomOut() {
        scale = Math.max(scale / 1.5, 0.5);
    }

    function rotate() {
        // Not implemented - would need CSS transform rotation
    }

    function handleWheel(event: WheelEvent) {
        if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            if (event.deltaY < 0) {
                zoomIn();
            } else {
                zoomOut();
            }
        } else if (scale > 1) {
            event.preventDefault();
            translateX -= event.deltaX;
            translateY -= event.deltaY;
        }
    }

    function handleMouseDown(event: MouseEvent) {
        if (scale <= 1) return;
        if (event.button !== 0) return;
        isDragging = true;
        startX = event.clientX;
        startY = event.clientY;
        startTranslateX = translateX;
        startTranslateY = translateY;
        event.preventDefault();
    }

    function handleMouseMove(event: MouseEvent) {
        if (!isDragging) return;
        translateX = startTranslateX + (event.clientX - startX);
        translateY = startTranslateY + (event.clientY - startY);
    }

    function handleMouseUp() {
        isDragging = false;
    }

    function handleTouchStart(event: TouchEvent) {
        if (event.touches.length === 1) {
            if (scale > 1) {
                isDragging = true;
                startX = event.touches[0].clientX;
                startY = event.touches[0].clientY;
                startTranslateX = translateX;
                startTranslateY = translateY;
            }
        } else if (event.touches.length === 2) {
            isDragging = false;
            const dx = event.touches[0].clientX - event.touches[1].clientX;
            const dy = event.touches[0].clientY - event.touches[1].clientY;
            touchStartDistance = Math.sqrt(dx * dx + dy * dy);
            touchStartScale = scale;
        }
    }

    function handleTouchMove(event: TouchEvent) {
        if (event.touches.length === 1 && isDragging && scale > 1) {
            event.preventDefault();
            translateX = startTranslateX + (event.touches[0].clientX - startX);
            translateY = startTranslateY + (event.touches[0].clientY - startY);
        } else if (event.touches.length === 2) {
            event.preventDefault();
            const dx = event.touches[0].clientX - event.touches[1].clientX;
            const dy = event.touches[0].clientY - event.touches[1].clientY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            scale = Math.max(0.5, Math.min(5, touchStartScale * (distance / touchStartDistance)));
        }
    }

    function handleTouchEnd() {
        isDragging = false;
    }

    function handleKeyDown(event: KeyboardEvent) {
        if (!open) return;
        switch (event.key) {
            case "ArrowRight":
                goToNext();
                break;
            case "ArrowLeft":
                goToPrevious();
                break;
            case "Escape":
                open = false;
                break;
            case "+":
            case "=":
                zoomIn();
                break;
            case "-":
                zoomOut();
                break;
            case "0":
                resetTransform();
                break;
        }
    }

    let previousBodyOverflow = "";

    $effect(() => {
        if (!open) return;

        previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousBodyOverflow;
        };
    });

    onMount(() => {
        if (typeof window !== "undefined") {
            window.addEventListener("keydown", handleKeyDown);
        }
    });

    onDestroy(() => {
        if (typeof window !== "undefined") {
            window.removeEventListener("keydown", handleKeyDown);
        }
    });
</script>

<Drawer bind:open>
    <DrawerContent
        class="w-full fixed inset-0 z-50 h-full p-0 bg-black/95 backdrop-blur-sm data-[vaul-drawer-direction=bottom]:h-full data-[vaul-drawer-direction=bottom]:max-h-full"
    >
        {#if open && images.length > 0}
            <div class="fixed top-4 left-4 right-4 flex items-center justify-between z-10 pointer-events-none">
                <div class="flex items-center gap-2 pointer-events-auto">
                    <span class="prose prose-sm text-white/80 bg-black/50 px-3 py-1 rounded-full">
                        {currentIndex + 1} / {images.length}
                    </span>
                </div>
                <div class="flex items-center gap-1 pointer-events-auto">
                    <button
                        type="button"
                        class="rounded-full bg-black/50 text-white p-2 hover:bg-black/70 transition-colors"
                        onclick={zoomOut}
                        aria-label="کوچک‌تر"
                    >
                        <HugeiconsIcon icon={ZoomOutIcon} size={20} />
                    </button>
                    <button
                        type="button"
                        class="rounded-full bg-black/50 text-white p-2 hover:bg-black/70 transition-colors"
                        onclick={zoomIn}
                        aria-label="بزرگ‌تر"
                    >
                        <HugeiconsIcon icon={ZoomInIcon} size={20} />
                    </button>
                    <button
                        type="button"
                        class="rounded-full bg-black/50 text-white p-2 hover:bg-black/70 transition-colors"
                        onclick={rotate}
                        aria-label="چرخش"
                    >
                        <HugeiconsIcon icon={RotateCcwIcon} size={20} />
                    </button>
                    <button
                        type="button"
                        class="rounded-full bg-black/50 text-white p-2 hover:bg-black/70 transition-colors"
                        onclick={() => (open = false)}
                        aria-label="بستن"
                    >
                        <HugeiconsIcon icon={XIcon} size={20} />
                    </button>
                </div>
            </div>

            <div
                class="fixed inset-0 flex items-center justify-center touch-none"
                role="button"
                tabindex="0"
                onwheel={handleWheel}
                onmousedown={handleMouseDown}
                onmousemove={handleMouseMove}
                onmouseup={handleMouseUp}
                onmouseleave={handleMouseUp}
                ontouchstart={handleTouchStart}
                ontouchmove={handleTouchMove}
                ontouchend={handleTouchEnd}
                onkeydown={(e) => {
                    if (e.key === "ArrowRight") goToNext();
                    else if (e.key === "ArrowLeft") goToPrevious();
                    else if (e.key === "Escape") open = false;
                    else if (e.key === "+" || e.key === "=") zoomIn();
                    else if (e.key === "-") zoomOut();
                    else if (e.key === "0") resetTransform();
                }}
            >
                <button
                    type="button"
                    class="absolute left-4 z-10 rounded-full bg-black/50 text-white p-3 hover:bg-black/70 transition-colors pointer-events-auto"
                    onclick={goToPrevious}
                    aria-label="عکس قبلی"
                    hidden={currentIndex === 0}
                >
                    <HugeiconsIcon icon={ChevronRightIcon} size={24} />
                </button>

                <img
                    src={images[currentIndex]}
                    alt={`عکس ${currentIndex + 1}`}
                    class={cn("max-w-full max-h-full object-contain transition-transform duration-100", "touch-none select-none")}
                    style={`transform: translate(${translateX}px, ${translateY}px) scale(${scale}); transform-origin: center center;`}
                />

                <button
                    type="button"
                    class="absolute right-4 z-10 rounded-full bg-black/50 text-white p-3 hover:bg-black/70 transition-colors pointer-events-auto"
                    onclick={goToNext}
                    aria-label="عکس بعدی"
                    hidden={currentIndex === images.length - 1}
                >
                    <HugeiconsIcon icon={ChevronLeftIcon} size={24} />
                </button>
            </div>

            <div class="fixed bottom-4 left-4 right-4 flex justify-center pointer-events-none">
                <div class="flex items-center gap-2 bg-black/50 px-4 py-2 rounded-full pointer-events-auto">
                    {#each images as _, index (index)}
                        <button
                            type="button"
                            class={cn(
                                "w-2 h-2 rounded-full transition-all",
                                index === currentIndex ? "bg-white w-6" : "bg-white/50 hover:bg-white/70",
                            )}
                            onclick={() => {
                                currentIndex = index;
                                resetTransform();
                            }}
                            aria-label={`عکس ${index + 1}`}
                        ></button>
                    {/each}
                </div>
            </div>
        {/if}
    </DrawerContent>
</Drawer>
