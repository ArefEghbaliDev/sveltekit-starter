# Patterns: remote queries in components

Contents

1. `AsyncBoundary` wrapper with default snippets
2. Error panel with narrowing and retry
3. Skeleton that matches layout
4. Search/pagination with `$effect.pending()`
5. Detail page: boundary in the page, async child
6. Per-item lookups with `query.batch`
7. Logging with `onerror`
8. Refresh after a mutation
9. Troubleshooting

---

## 1. `AsyncBoundary` wrapper

```svelte
<!-- lib/components/AsyncBoundary.svelte -->
<script lang="ts">
    import type { Snippet } from "svelte";

    let {
        children,
        pending,
        failed,
        onerror,
        label = "Loading",
    }: {
        children: Snippet;
        pending?: Snippet;
        failed?: Snippet<[error: unknown, reset: () => void]>;
        onerror?: (error: unknown, reset: () => void) => void;
        label?: string;
    } = $props();
</script>

<svelte:boundary {onerror}>
    {@render children()}

    {#snippet pending()}
        {#if pending}
            {@render pending()}
        {:else}
            <p role="status" aria-live="polite">{label}…</p>
        {/if}
    {/snippet}

    {#snippet failed(error, reset)}
        {#if failed}
            {@render failed(error, reset)}
        {:else}
            <div role="alert">
                <p>{error instanceof Error ? error.message : "Something went wrong."}</p>
                <button onclick={reset}>Try again</button>
            </div>
        {/if}
    {/snippet}
</svelte:boundary>
```

Careful: inside the wrapper, the local `pending`/`failed` prop names shadow the inner snippet names. If that causes confusion, rename the props (`pendingContent`, `failedContent`) and keep the boundary's snippets named `pending` / `failed`.

Usage:

```svelte
<AsyncBoundary label="Loading comments">
    <CommentList {postId} />
</AsyncBoundary>
```

## 2. Error panel with narrowing and retry

```svelte
<!-- lib/components/ErrorPanel.svelte -->
<script lang="ts">
    let { error, reset }: { error: unknown; reset: () => void } = $props();

    const message = $derived(error instanceof Error ? error.message : typeof error === "string" ? error : "Unexpected error");
</script>

<div role="alert" class="error-panel">
    <p>{message}</p>
    <button onclick={reset}>Try again</button>
</div>
```

SvelteKit's `HttpError` (from `error(404, ...)`) exposes `status` and `body.message`; narrow with `isHttpError` from `@sveltejs/kit` when you want to show a different UI for 404 vs 5xx.

## 3. Skeleton that matches layout

Reserve the same height/width as the real content to avoid layout shift:

```svelte
<ul aria-hidden="true" class="skeleton-list">
    {#each { length: 5 } as _}
        <li class="skeleton-row"></li>
    {/each}
</ul>

<style>
    .skeleton-row {
        height: 3rem;
        border-radius: 0.5rem;
        background: color-mix(in srgb, currentColor 12%, transparent);
    }
</style>
```

Pair it with a visually hidden `role="status"` message so screen readers hear that something is loading.

## 4. Search/pagination with `$effect.pending()`

```svelte
<!-- SearchResults.svelte (a child rendered INSIDE the boundary) -->
<script lang="ts">
    import { searchPosts } from "./data.remote";
    let { q, page }: { q: string; page: number } = $props();

    const results = $derived(await searchPosts({ q, page }));
    const updating = $derived($effect.pending() > 0);
</script>

<div aria-busy={updating} class:stale={updating}>
    {#each results.items as item (item.id)}
        <article>{item.title}</article>
    {/each}
</div>
```

```svelte
<!-- +page.svelte -->
<script lang="ts">
    let q = $state("");
    let page = $state(1);
</script>

<input bind:value={q} />
<svelte:boundary>
    <SearchResults {q} {page} />
    {#snippet pending()}<Skeleton />{/snippet}
    {#snippet failed(e, reset)}<ErrorPanel error={e} {reset} />{/snippet}
</svelte:boundary>
```

Debounce `q` before passing it down (e.g. a `$state` updated on a timer) to avoid a request per keystroke. Query argument objects are order-insensitive for the cache key.

## 5. Detail page: boundary in the page, async child

```svelte
<!-- routes/blog/[slug]/+page.svelte -->
<script lang="ts">
    import { page } from "$app/state";
    import PostView from "./PostView.svelte";
</script>

<svelte:boundary>
    <PostView slug={page.params.slug} />
    {#snippet pending()}<PostSkeleton />{/snippet}
    {#snippet failed(error, reset)}<ErrorPanel {error} {reset} />{/snippet}
</svelte:boundary>
```

```svelte
<!-- routes/blog/[slug]/PostView.svelte -->
<script lang="ts">
    import { getPost } from "../data.remote";
    let { slug }: { slug: string } = $props();
    const post = $derived(await getPost(slug));
</script>

<h1>{post.title}</h1>
<div>{@html post.html}</div>
<!-- only for trusted/sanitized HTML -->
```

`page.params.slug` can be `undefined` in types; handle or assert deliberately.

## 6. Per-item lookups with `query.batch`

```ts
// weather.remote.ts
export const getWeather = query.batch(v.string(), async (cityIds) => {
    const rows = await db.weatherFor(cityIds); // one DB call for all
    const byId = new Map(rows.map((r) => [r.city_id, r]));
    return (cityId) => byId.get(cityId);
});
```

```svelte
{#each cities as city (city.id)}
    <svelte:boundary>
        <CityWeather weather={await getWeather(city.id)} />
        {#snippet pending()}<WeatherSkeleton />{/snippet}
        {#snippet failed()}<p>{city.name}: unavailable</p>{/snippet}
    </svelte:boundary>
{/each}
```

Each item gets its own boundary so one failure doesn't take down the list.

## 7. Logging with `onerror`

```svelte
<script lang="ts">
    function report(error: unknown, reset: () => void) {
        console.error(error); // or send to your monitoring service
    }
</script>

<svelte:boundary onerror={report}>
    …
    {#snippet failed(error, reset)}…{/snippet}
</svelte:boundary>
```

`onerror` runs alongside `failed`. If a boundary has `onerror` but no `failed`, its content is not replaced by default UI; you'd need to manage the error state yourself.

## 8. Refresh after a mutation

Client-side: `await getPosts().refresh()` (e.g. in a `command` call's `.then`), or `onclick={() => getPosts().refresh()}` for a manual "Check for new posts" button. The boundary won't re-show `pending`; use `$effect.pending()` for a subtle indicator.

Server-side in a `form`/`command` handler: `void getPosts().refresh()` (the framework awaits it and ships the fresh data with the response, which replaces default invalidate-everything). See `sveltekit-remote-forms` for the form side.

## 9. Troubleshooting

| Symptom                                                                             | Likely cause / fix                                                                                                          |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Compiler/runtime error that `await` can't be used outside a boundary with `pending` | No `<svelte:boundary>` with a `pending` snippet above the await; add one (in the parent, not the same component's script)   |
| Await in `<script>` throws or flashes despite a boundary in the same file           | The boundary is a sibling/descendant, not an ancestor. Move the awaiting code to a child component                          |
| `pending` never shows on refresh or arg change                                      | By design: only first load. Use `$effect.pending()`                                                                         |
| Content missing from SSR HTML                                                       | It's inside a boundary with `pending`: server renders only the pending snippet. Move it outside, or accept client-side load |
| Page flashes empty then content                                                     | Skeleton doesn't match layout, or no `pending` snippet                                                                      |
| Retry keeps failing instantly                                                       | Cached failed query; call `.refresh()` on it before `reset()`                                                               |
| Query used on adapter-static site fails                                             | Queries don't work on fully prerendered pages; use `prerender` functions                                                    |
| Type error on argument                                                              | Query with a schema takes the schema's _input_ type; check the schema                                                       |
| Whole page blank on one widget failure                                              | No local `failed` snippet; add per-region boundaries                                                                        |
