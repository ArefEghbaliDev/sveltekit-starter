<script lang="ts">
    import EmptyState from "#lib/components/shared/empty-state.svelte";
    import { getMovementsByCategory, getPublicMovements, usePublicMovement } from "#lib/features/movement/data.remote.ts";
    import type { PublicMovement } from "@fitness/schema";
    import { Button, Skeleton } from "@fitness/ui";
    import { CheckIcon, Loading03Icon, PlusIcon, WifiError01Icon } from "@hugeicons/core-free-icons";
    import { HugeiconsIcon } from "@hugeicons/svelte";
    import { cn } from "cn";

    type SelectedMovement = { id: string; name: string };

    type Props = {
        search: string;
        selectedMovements: SelectedMovement[];
        onpick: (movement: { id: string; name: string }) => void;
        source?: "mine" | "library";
    };

    let { search, selectedMovements, onpick, source = "mine" }: Props = $props();

    /** Public movement id -> coach movement id, so a pick shows as selected before the parent updates. */
    let pickedIds = $state<Record<string, string>>({});
    let pendingId = $state<string | null>(null);
    let pickError = $state("");

    /**
     * The only pagination state: which pages are loaded, and for which
     * search/source. When the term changes the count resets by derivation.
     */
    let loadedPages = $state({ term: "", pages: 1 });
    const term = $derived(`${source}\u0000${search.trim()}`);
    const pageCount = $derived(loadedPages.term === term ? loadedPages.pages : 1);
    const pages = $derived(Array.from({ length: pageCount }, (_, index) => index + 1));
    const searching = $derived(search.trim().length > 0);
    const selectedIds = $derived(selectedMovements.map((movement) => movement.id));

    function formatDuration(seconds: number | null): string {
        if (seconds === null || !Number.isFinite(seconds)) return "";
        const total = Math.max(0, Math.round(seconds));
        return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    }

    async function pickFromLibrary(item: PublicMovement) {
        if (pendingId !== null) return;

        pendingId = item.id;
        pickError = "";

        try {
            const result = await usePublicMovement({ publicMovementId: item.id });
            pickedIds[item.id] = result.id;
            onpick({ id: result.id, name: item.name });
        } catch (err) {
            console.error("usePublicMovement failed", err);
            pickError = "افزودن حرکت ناموفق بود، دوباره روی حرکت بزنید";
        } finally {
            pendingId = null;
        }
    }

    /** Appends the next page when the sentinel at the bottom of the list scrolls into view. */
    function loadNextPage(node: HTMLElement, pageNumber: number) {
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return;
                observer.disconnect();
                if (pages.at(-1) !== pageNumber) return;
                loadedPages = { term, pages: pageNumber + 1 };
            },
            { root: node.closest("ul") ?? undefined, rootMargin: "120px" },
        );

        observer.observe(node);

        return { destroy: () => observer.disconnect() };
    }
</script>

{#snippet loadingRows()}
    <li class="list-none flex flex-col gap-1.5" aria-hidden="true">
        <Skeleton class="w-full h-14" />
        <Skeleton class="w-full h-14" />
        <Skeleton class="w-full h-14" />
        <Skeleton class="w-full h-14" />
    </li>
{/snippet}

{#snippet loadFailed(reset: () => void)}
    <li class="list-none">
        <EmptyState
            title="بارگذاری خطا خورد"
            description="بارگذاری حرکت ها خطا خورد، لطفا بعدا دوباره امتحان کن"
            icon={WifiError01Icon}
        >
            <Button type="button" variant="outline" size="sm" onclick={reset}>تلاش دوباره</Button>
        </EmptyState>
    </li>
{/snippet}

{#snippet pinnedSelected()}
    {#if searching && selectedMovements.length > 0}
        <li class="list-none pb-1.5 mb-1.5 border-b border-border">
            <div role="group" aria-label="حرکت‌های انتخاب‌شده" class="flex flex-col gap-1.5">
                <p class="prose prose-sm text-muted-foreground px-1">انتخاب‌شده‌ها</p>
                {#each selectedMovements as movement (movement.id)}
                    <button
                        type="button"
                        aria-label={movement.name}
                        aria-pressed="true"
                        class="w-full border-b border-primary/40 bg-primary/5 p-1 flex items-center justify-between gap-2 text-right"
                        onclick={() => onpick({ id: movement.id, name: movement.name })}
                    >
                        <span class="prose text-foreground truncate">{movement.name}</span>
                        <span
                            class="rounded-full size-8 flex items-center justify-center shrink-0 bg-primary text-primary-foreground"
                        >
                            <HugeiconsIcon icon={CheckIcon} size={18} />
                        </span>
                    </button>
                {/each}
            </div>
        </li>
    {/if}
{/snippet}

{#if source === "mine"}
    <ul class="flex flex-col gap-1.5 flex-1 min-h-0 overflow-y-auto list-none p-0 m-0" aria-label="حرکت‌های من">
        {@render pinnedSelected()}
        {#each pages as pageNumber (pageNumber)}
            <svelte:boundary>
                {@const movements = await getMovementsByCategory({
                    category: "all",
                    page: pageNumber,
                    limit: 20,
                    search: searching ? search : undefined,
                })}
                {#snippet pending()}
                    {@render loadingRows()}
                {/snippet}
                {#snippet failed(_error, reset)}
                    {@render loadFailed(reset)}
                {/snippet}
                {#each movements.data as movement (movement.id)}
                    {@const selected = selectedIds.includes(movement.id)}
                    {#if !(searching && selected)}
                        <li>
                            <button
                                type="button"
                                aria-label={movement.name}
                                aria-pressed={selected}
                                class={cn(
                                    "w-full border-b border-border p-1 flex items-center justify-between gap-2",
                                    selected && "border-primary/40 bg-primary/5",
                                )}
                                onclick={() => {
                                    onpick({ id: movement.id, name: movement.name });
                                }}
                            >
                                <span class="flex flex-col text-right min-w-0">
                                    <p class="prose text-foreground truncate">{movement.name}</p>
                                    <p class="prose prose-sm text-muted-foreground truncate">
                                        {movement.categories.map((category) => category.name).join(" ، ")}
                                    </p>
                                </span>
                                <span
                                    class={cn(
                                        "rounded-full size-8 flex items-center justify-center shrink-0",
                                        selected
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-secondary text-secondary-foreground",
                                    )}
                                >
                                    {#if selected}
                                        <HugeiconsIcon icon={CheckIcon} size={18} />
                                    {:else}
                                        <HugeiconsIcon icon={PlusIcon} size={18} />
                                    {/if}
                                </span>
                            </button>
                        </li>
                    {/if}
                {:else}
                    {#if pageNumber === 1}
                        <li class="list-none">
                            <p class="prose prose-sm text-muted-foreground py-6 text-center">حرکتی مطابق جستجو پیدا نشد</p>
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
    <ul class="flex flex-col gap-1.5 flex-1 min-h-0 overflow-y-auto list-none p-0 m-0" aria-label="حرکت‌های کتابخانه">
        {@render pinnedSelected()}
        {#if pickError}
            <li class="list-none">
                <p
                    role="alert"
                    class="rounded-lg border border-destructive/30 bg-destructive/10 p-2 prose prose-sm text-destructive"
                >
                    {pickError}
                </p>
            </li>
        {/if}
        {#each pages as pageNumber (pageNumber)}
            <svelte:boundary>
                {@const movements = await getPublicMovements({
                    search: searching ? search : undefined,
                    page: pageNumber,
                })}
                {#snippet pending()}
                    {@render loadingRows()}
                {/snippet}
                {#snippet failed(_error, reset)}
                    {@render loadFailed(reset)}
                {/snippet}
                {#each movements.data as movement (movement.id)}
                    {@const selectedId = pickedIds[movement.id] ?? movement.materializedMovementId ?? ""}
                    {@const selected = selectedIds.includes(selectedId)}
                    {@const isPending = pendingId === movement.id}
                    {@const duration = formatDuration(movement.durationSec)}
                    {#if !(searching && selected)}
                        <li>
                            <button
                                type="button"
                                aria-label={isPending ? `در حال افزودن ${movement.name}` : movement.name}
                                aria-pressed={selected}
                                aria-busy={isPending}
                                disabled={pendingId !== null}
                                class={cn(
                                    "w-full border-b border-border p-1 flex items-center justify-between gap-2 text-right",
                                    selected && "border-primary/40 bg-primary/5",
                                    pendingId !== null && !isPending && "opacity-60",
                                )}
                                onclick={() => pickFromLibrary(movement)}
                            >
                                <span class="flex items-center gap-2 min-w-0">
                                    <img
                                        src={movement.thumbnailUrl}
                                        alt=""
                                        width="56"
                                        height="56"
                                        loading="lazy"
                                        class="rounded-lg size-14 object-cover bg-muted shrink-0"
                                    />
                                    <span class="flex flex-col text-right min-w-0">
                                        <p class="prose text-foreground truncate">
                                            {movement.name}
                                        </p>
                                        <p class="prose prose-sm text-muted-foreground truncate">
                                            {movement.category.name}{duration ? ` • ${duration}` : ""}
                                        </p>
                                    </span>
                                </span>
                                <span
                                    class={cn(
                                        "rounded-full size-8 flex items-center justify-center shrink-0",
                                        selected
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-secondary text-secondary-foreground",
                                    )}
                                >
                                    {#if isPending}
                                        <HugeiconsIcon icon={Loading03Icon} size={18} class="animate-spin" />
                                    {:else if selected}
                                        <HugeiconsIcon icon={CheckIcon} size={18} />
                                    {:else}
                                        <HugeiconsIcon icon={PlusIcon} size={18} />
                                    {/if}
                                </span>
                            </button>
                        </li>
                    {/if}
                {:else}
                    {#if pageNumber === 1}
                        <li class="list-none">
                            <p class="prose prose-sm text-muted-foreground py-6 text-center">
                                {searching ? "حرکتی مطابق جستجو در کتابخانه پیدا نشد" : "حرکتی در کتابخانه پیدا نشد"}
                            </p>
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
