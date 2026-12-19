<script lang="ts">
    import { getMovementsByCategory, getPublicMovements } from "#lib/features/movement/data.remote.ts";
    import MovementCard from "./movement-card.svelte";
    import PublicMovementCard from "./public-movement-card.svelte";
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import { Button, Skeleton } from "@fitness/ui";
    import { PlusIcon, Search01Icon, WifiError01Icon } from "@hugeicons/core-free-icons";
    import { fly } from "svelte/transition";

    type Source = "mine" | "public";

    type Props = {
        category: string;
        search: string;
        source?: Source;
    };

    let { category, search, source = "mine" }: Props = $props();

    let debouncedSearch = $state("");
    let loadedPages = $state({ term: "", pages: 1 });

    const term = $derived(`${source}\u0000${category}\u0000${debouncedSearch.trim()}`);
    const pageCount = $derived(loadedPages.term === term ? loadedPages.pages : 1);
    const pages = $derived(Array.from({ length: pageCount }, (_, index) => index + 1));
    const searching = $derived(debouncedSearch.trim().length > 0);

    // Debounce the search term so the list isn't refetched on every keystroke.
    $effect(() => {
        const term = search.trim();
        const timer = setTimeout(() => {
            debouncedSearch = term;
        }, 300);
        return () => clearTimeout(timer);
    });

    /** Appends the next page when the sentinel at the bottom scrolls into view. */
    function loadNextPage(node: HTMLElement, pageNumber: number) {
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return;
                observer.disconnect();
                if (pages.at(-1) !== pageNumber) return;
                loadedPages = { term, pages: pageNumber + 1 };
            },
            { rootMargin: "120px" },
        );

        observer.observe(node);

        return { destroy: () => observer.disconnect() };
    }
</script>

{#snippet loadingRows()}
    <li class="list-none flex flex-col gap-1.5" aria-hidden="true">
        <Skeleton class="w-14 h-14 rounded-lg shrink-0" />
        <div class="flex-1 flex flex-col gap-2">
            <Skeleton class="h-4 w-3/4 rounded" />
            <Skeleton class="h-3 w-1/2 rounded" />
        </div>
    </li>
{/snippet}

{#snippet loadFailed(reset: () => void)}
    <li class="list-none py-10 text-center">
        <EmptyState
            title="بارگذاری خطا خورد"
            description="بارگذاری حرکت ها خطا خورد، لطفا بعدا دوباره امتحان کن"
            icon={WifiError01Icon}
        >
            <Button type="button" variant="outline" size="sm" onclick={reset}>تلاش دوباره</Button>
        </EmptyState>
    </li>
{/snippet}

{#if source === "public"}
    <ul class="flex flex-col gap-2 list-none p-0 m-0" aria-label="حرکت‌های عمومی">
        {#each pages as pageNumber (pageNumber)}
            <svelte:boundary>
                {@const movements = await getPublicMovements({
                    search: searching ? debouncedSearch : undefined,
                    categoryId: category === "all" ? undefined : category,
                    page: pageNumber,
                })}
                {#snippet pending()}
                    {@render loadingRows()}
                {/snippet}
                {#snippet failed(_error, reset)}
                    {@render loadFailed(reset)}
                {/snippet}
                {#each movements.data as movement, index (movement.id)}
                    <li in:fly={{ y: 12, duration: 250, delay: Math.min(index * 40, 240) }}>
                        <PublicMovementCard item={movement} />
                    </li>
                {:else}
                    {#if pageNumber === 1}
                        <li class="list-none py-10 text-center">
                            <EmptyState icon={Search01Icon} title="حرکتی پیدا نشد" description="حرکتی در کتابخانه پیدا نشد" />
                        </li>
                    {/if}
                {/each}
                {#if pageNumber === pages.length && movements.pagination.hasNextPage}
                    <li class="list-none h-px" aria-hidden="true" use:loadNextPage={pageNumber}></li>
                {/if}
            </svelte:boundary>
        {/each}
    </ul>
{:else}
    <ul class="flex flex-col gap-2 list-none p-0 m-0" aria-label="حرکتم">
        {#each pages as pageNumber (pageNumber)}
            <svelte:boundary>
                {@const movements = await getMovementsByCategory({
                    category,
                    page: pageNumber,
                    limit: 10,
                    search: searching ? debouncedSearch : undefined,
                })}
                {#snippet pending()}
                    {@render loadingRows()}
                {/snippet}
                {#snippet failed(_error, reset)}
                    {@render loadFailed(reset)}
                {/snippet}
                {#each movements.data as movement, index (movement.id)}
                    <li in:fly={{ y: 12, duration: 250, delay: Math.min(index * 40, 240) }}>
                        <MovementCard item={movement} />
                    </li>
                {:else}
                    {#if pageNumber === 1}
                        <li class="list-none py-10 text-center">
                            {#if searching || category !== "all"}
                                <EmptyState
                                    icon={Search01Icon}
                                    title="نتیجه‌ای پیدا نشد"
                                    description="جستجو را تغییر بدهید یا دسته‌بندی دیگری را انتخاب کنید"
                                />
                            {:else}
                                <EmptyState
                                    icon={PlusIcon}
                                    title="هنوز حرکتی نداری"
                                    description="اولین حرکت را بساز تا در برنامه‌های تمرینی از آن استفاده کنی"
                                >
                                    <Button type="button" class="mt-2" href="/movements/create">ساخت حرکت</Button>
                                </EmptyState>
                            {/if}
                        </li>
                    {/if}
                {/each}
                {#if pageNumber === pages.length && movements.pagination.hasNextPage}
                    <li class="list-none h-px" aria-hidden="true" use:loadNextPage={pageNumber}></li>
                {/if}
            </svelte:boundary>
        {/each}
    </ul>
{/if}
