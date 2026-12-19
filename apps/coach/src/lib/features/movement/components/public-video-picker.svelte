<script lang="ts">
    import { CheckIcon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import type { PublicVideo } from "@fitness/schema";
    import { Button, Drawer, DrawerContent, DrawerHeader, DrawerTitle, Input, Skeleton } from "@fitness/ui";
    import { cn } from "cn";
    import { getPublicVideos } from "#lib/features/video/data.remote.ts";

    type Props = {
        open?: boolean;
        selectedId?: string | null;
        onSelect: (video: PublicVideo) => void;
    };

    let { open = $bindable(false), selectedId = null, onSelect }: Props = $props();

    let search = $state("");
    let debouncedSearch = $state("");
    let videos = $state<PublicVideo[]>([]);
    let page = $state(1);
    let hasNext = $state(false);
    let loading = $state(false);
    let loadingMore = $state(false);
    let error = $state("");
    /** Drops responses that belong to an older search term or drawer session. */
    let requestToken = 0;

    // Debounce the search box; the timer resets on every keystroke and on unmount.
    $effect(() => {
        const term = search;
        const timer = setTimeout(() => {
            debouncedSearch = term.trim();
        }, 300);
        return () => clearTimeout(timer);
    });

    // Reload page 1 on open (presigned URLs expire) and whenever the search changes.
    $effect(() => {
        if (!open) return;
        void loadFirstPage(debouncedSearch);
    });

    function formatDuration(seconds: number | null): string {
        if (seconds === null || !Number.isFinite(seconds)) return "";
        const total = Math.max(0, Math.round(seconds));
        return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    }

    async function loadFirstPage(term: string) {
        const token = ++requestToken;
        videos = [];
        page = 1;
        hasNext = false;
        loading = true;
        loadingMore = false;
        error = "";
        try {
            const res = await getPublicVideos({ search: term || undefined, page: 1 });
            if (token !== requestToken) return;
            videos = res.data;
            page = res.pagination.page;
            hasNext = res.pagination.hasNextPage;
        } catch (err) {
            if (token !== requestToken) return;
            console.error("getPublicVideos failed", err);
            videos = [];
            page = 1;
            hasNext = false;
            error = "بارگذاری ویدیوها ناموفق بود";
        } finally {
            if (token === requestToken) loading = false;
        }
    }

    async function loadMore() {
        if (!open || loading || loadingMore || !hasNext) return;
        const token = requestToken;
        loadingMore = true;
        error = "";
        try {
            const res = await getPublicVideos({
                search: debouncedSearch || undefined,
                page: page + 1,
            });
            if (token !== requestToken) return;
            videos = [...videos, ...res.data];
            page = res.pagination.page;
            hasNext = res.pagination.hasNextPage;
        } catch (err) {
            if (token !== requestToken) return;
            console.error("getPublicVideos failed", err);
            error = "بارگذاری بیشتر ویدیوها ناموفق بود";
        } finally {
            if (token === requestToken) loadingMore = false;
        }
    }

    function handleScroll(event: Event) {
        const el = event.currentTarget as HTMLUListElement;
        const distance = el.scrollHeight - Math.abs(el.scrollTop) - el.clientHeight;
        if (distance < 120) void loadMore();
    }

    function retry() {
        if (videos.length === 0) void loadFirstPage(debouncedSearch);
        else void loadMore();
    }

    function select(video: PublicVideo) {
        onSelect(video);
        open = false;
    }
</script>

<Drawer bind:open>
    <DrawerContent
        class="data-[vaul-drawer-direction=bottom]:h-[85dvh] data-[vaul-drawer-direction=bottom]:max-h-[85dvh]"
        dir="rtl"
    >
        <DrawerHeader class="text-start">
            <DrawerTitle>کتابخانه ویدیوها</DrawerTitle>
            <p class="prose prose-sm text-muted-foreground">یک ویدیوی آماده را انتخاب کنید؛ نیازی به بارگذاری نیست</p>
        </DrawerHeader>
        <div class="px-4 pb-3">
            <Input type="search" bind:value={search} placeholder="جستجوی ویدیو…" aria-label="جستجوی ویدیو در کتابخانه" />
        </div>
        <ul
            class="flex-1 min-h-0 overflow-y-auto px-4 pb-6 flex flex-col gap-2 list-none"
            onscroll={handleScroll}
            aria-busy={loading || loadingMore}
            aria-label="ویدیوهای کتابخانه"
        >
            {#if loading && videos.length === 0}
                {#each Array(6).keys() as row (row)}
                    {@render skeletonRow()}
                {/each}
            {:else if error && videos.length === 0}
                <li class="py-10 flex flex-col items-center gap-3 text-center">
                    <p class="prose prose-sm text-muted-foreground">{error}</p>
                    <Button type="button" variant="outline" size="sm" onclick={retry}>تلاش دوباره</Button>
                </li>
            {:else if videos.length === 0}
                <li class="py-10">
                    <p class="prose prose-sm text-muted-foreground text-center">ویدیویی پیدا نشد</p>
                </li>
            {:else}
                {#each videos as video (video.id)}
                    {@const selected = selectedId === video.id}
                    {@const duration = formatDuration(video.durationSec)}
                    <li>
                        <button
                            type="button"
                            aria-pressed={selected}
                            onclick={() => select(video)}
                            class={cn(
                                "w-full min-h-11 rounded-lg border bg-card p-2 flex items-center gap-3 text-start transition-colors",
                                selected
                                    ? "border-primary/50 bg-primary/5 ring-2 ring-primary/25"
                                    : "border-border active:bg-secondary/40",
                            )}
                        >
                            <img
                                src={video.thumbnailUrl}
                                alt=""
                                width="96"
                                height="64"
                                loading="lazy"
                                class="rounded-lg w-24 h-16 object-cover bg-muted shrink-0"
                            />
                            <span class="flex flex-col gap-1 min-w-0 flex-1">
                                <span class="prose text-foreground font-medium truncate">
                                    {video.name}
                                </span>
                                {#if duration}
                                    <span
                                        class="self-start rounded-full bg-secondary text-secondary-foreground px-2 py-0.5 prose prose-xs tabular-nums"
                                    >
                                        {duration}
                                    </span>
                                {/if}
                            </span>
                            {#if selected}
                                <span
                                    class="rounded-full size-6 shrink-0 bg-primary text-primary-foreground flex items-center justify-center"
                                    aria-hidden="true"
                                >
                                    <HugeiconsIcon icon={CheckIcon} size={16} />
                                </span>
                            {/if}
                        </button>
                    </li>
                {/each}
                {#if loadingMore}
                    {@render skeletonRow()}
                {:else if error}
                    <li class="py-4 flex flex-col items-center gap-2">
                        <p class="prose prose-sm text-muted-foreground">{error}</p>
                        <Button type="button" variant="outline" size="sm" onclick={retry}>تلاش دوباره</Button>
                    </li>
                {/if}
            {/if}
        </ul>
    </DrawerContent>
</Drawer>

{#snippet skeletonRow()}
    <li class="rounded-lg border border-border bg-card p-2 flex items-center gap-3" aria-hidden="true">
        <Skeleton class="w-24 h-16 rounded-lg shrink-0" />
        <div class="flex-1 flex flex-col gap-2">
            <Skeleton class="h-4 w-2/3 rounded" />
            <Skeleton class="h-3 w-1/3 rounded" />
        </div>
    </li>
{/snippet}
