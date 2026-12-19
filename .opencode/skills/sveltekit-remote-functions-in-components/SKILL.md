---
name: sveltekit-remote-functions-in-components
description: How to consume SvelteKit remote functions (`query`, `query.batch`, `query.live`, `prerender`) inside Svelte 5 components using `await` expressions wrapped in a `svelte:boundary` element with `pending` and `failed` snippets, the pattern recommended by the Svelte team. Use this skill whenever the user fetches or displays data in a SvelteKit/Svelte 5 component, mentions remote functions, `.remote.ts`, `query()`, `await` in markup or `$derived(await ...)`, loading or error states, skeletons, spinners, retry buttons, `svelte:boundary`, `$effect.pending()`, or is replacing `+page.ts`/`+page.server.ts` load functions, `{#await}` blocks, or `onMount` fetching with remote queries. Use it even if they only say "show a list of X from the database" or "add a loading state" in a SvelteKit project, and also when debugging errors like "await_outside_boundary" or an `await` that never shows a loading state.
---

# Remote functions in components: `await` + `<svelte:boundary>`

The recommended way to read data with remote functions is to `await` the query directly in the component and wrap the awaiting markup in a `<svelte:boundary>` that provides:

- a `pending` snippet: shown while the awaits inside the boundary first resolve
- a `failed(error, reset)` snippet: shown if anything inside throws (including a rejected query)

Don't reach for `{#await}` blocks, `onMount` fetches, or `query.loading`/`.error` flags by default. They still work, but the boundary pattern is the idiomatic path.

This API is experimental (Svelte `compilerOptions.experimental.async`, SvelteKit `experimental.remoteFunctions`). When unsure of a detail, check https://svelte.dev/docs/kit/remote-functions and https://svelte.dev/docs/svelte/svelte-boundary rather than guessing. For writing forms (`form()` remote function), use the `sveltekit-remote-forms` skill if available.

## Prerequisites

Both flags enabled (in `vite.config.*` for SvelteKit 2.62+/3, or `svelte.config.js` on older 2.x):

```ts
sveltekit({
    compilerOptions: { experimental: { async: true } },
    experimental: { remoteFunctions: true },
});
```

Remote functions live in `*.remote.ts` files under `src/` (not inside a `server/` dir). Queries must not be used on fully prerendered pages (`export const prerender = true`, e.g. adapter-static).

## The core pattern

```ts
// src/routes/blog/data.remote.ts
import * as v from "valibot";
import { error } from "@sveltejs/kit";
import { query } from "$app/server";
import * as db from "$lib/server/db";

export const getPosts = query(async () => db.listPosts());

export const getPost = query(v.string(), async (slug) => {
    const post = await db.getPost(slug);
    if (!post) error(404, "Post not found");
    return post;
});
```

```svelte
<!-- src/routes/blog/+page.svelte -->
<script lang="ts">
    import { getPosts } from "./data.remote";
</script>

<h1>Recent posts</h1>

<svelte:boundary>
    <ul>
        {#each await getPosts() as post (post.slug)}
            <li><a href="/blog/{post.slug}">{post.title}</a></li>
        {/each}
    </ul>

    {#snippet pending()}
        <p role="status">Loading posts…</p>
    {/snippet}

    {#snippet failed(error, reset)}
        <div role="alert">
            <p>Couldn't load posts.</p>
            <button onclick={reset}>Try again</button>
        </div>
    {/snippet}
</svelte:boundary>
```

Query arguments are validated with a Standard Schema (Valibot/Zod) because every query is a public HTTP endpoint. The argument is serialized as the cache key.

## Rules that matter

**1. The boundary must be an ancestor of the `await`.** A boundary only catches/awaits things _inside_ it. This is the most common mistake:

```svelte
<!-- ❌ BAD: the await is in <script>, ABOVE the boundary in the same component -->
<script>
    const post = $derived(await getPost(slug));
</script>

<svelte:boundary>{post.title}{#snippet pending()}…{/snippet}</svelte:boundary>
```

Fix: either `await` inside the boundary's markup (`{(await getPost(slug)).title}`, `{@const post = await getPost(slug)}`), or move the awaiting code into a child component and put the boundary in the parent:

```svelte
<!-- +page.svelte -->
<svelte:boundary>
    <PostView {slug} />
    <!-- PostView does `$derived(await getPost(slug))` -->
    {#snippet pending()}<PostSkeleton />{/snippet}
    {#snippet failed(error, reset)}<ErrorPanel {error} {reset} />{/snippet}
</svelte:boundary>
```

**2. `pending` shows only on the first load.** After the boundary has resolved once, later async work (a query argument changes, `refresh()` is called) keeps the old UI visible until the new data arrives, and `pending` is _not_ shown again. For a subsequent-loading indicator use `$effect.pending()` (a count of in-flight promises in the current boundary):

```svelte
<script lang="ts">
    let search = $state("");
    const refreshing = $derived($effect.pending() > 0);
</script>

<input bind:value={search} aria-busy={refreshing} />
{#if refreshing}<span role="status">Updating…</span>{/if}

<svelte:boundary>
    {#each await searchPosts(search) as post (post.id)}…{/each}
    {#snippet pending()}<Skeleton />{/snippet}
</svelte:boundary>
```

Note `$effect.pending()` must be called from a component _inside_ the boundary it should observe (or the nearest enclosing one), so put it in a child component or inside the same markup region.

**3. `failed` replaces the boundary's content** and receives `(error, reset)`. `reset()` re-creates the boundary contents, re-running the awaits. `error` is `unknown`, so narrow before reading `.message`. In SvelteKit, expected errors thrown with `error(404, ...)` carry their message to the client; unexpected errors are sanitized by `handleError`, so don't depend on the raw server message for those. If a retry keeps returning the same failure, call `.refresh()` on the query in the retry handler before `reset()` (verify against the current docs for your version).

**4. SSR behavior.** If a boundary with a `pending` snippet is hit during SSR, the server renders only the `pending` snippet and the content loads on the client. Awaits _outside_ a `pending` boundary are resolved on the server and rendered into the HTML. So for SEO-critical or above-the-fold content that should be in the initial HTML, keep it outside a pending boundary where the app structure allows (check where your root/layout boundary is). For below-the-fold or non-essential widgets, a pending boundary is ideal.

**5. Errors bubble.** With no `failed` snippet on a boundary, errors bubble to the next enclosing boundary, and finally to SvelteKit's `+error.svelte`. Use that: one boundary per independent region (so one failing widget doesn't blank the page), plus the route-level `+error.svelte` as a backstop.

**6. Avoid waterfalls.** Independent awaits in the same template run in parallel. Awaiting sequentially in `<script>` (`const a = await x(); const b = await y();`) serializes them. Prefer `$derived(await …)`, template awaits, or `Promise.all`. When one query's argument depends on another's result, that dependency is real; otherwise don't chain.

**7. Dedupe is automatic.** Identical calls (`getPost('x')` in two components) share one request and one cache entry. So fetch where the data is used instead of drilling props through the tree. Because queries are cached while in use, `getPosts() === getPosts()`, and you can refresh without holding a reference: `getPosts().refresh()`.

**8. Don't mutate in render.** Queries are for reading. Writes go through `form` (preferred) or `command`, and commands can't be called during render. After a mutation, refresh the affected query (`getPosts().refresh()` on the client or inside the handler on the server).

## Layering boundaries

Pick granularity deliberately:

- **App/layout level:** a default `pending` (thin progress bar or blank) and `failed` as a safety net. Put it in `+layout.svelte`.
- **Region level:** one boundary per independent data region (sidebar, comments, stats) with a _shaped skeleton_ so layout doesn't jump.
- **Item level:** only for lists where each item loads its own query (use `query.batch` to avoid N+1).

```svelte
<main>
    <svelte:boundary>
        <Article {slug} />
        {#snippet pending()}<ArticleSkeleton />{/snippet}
        {#snippet failed(error, reset)}<ErrorPanel {error} {reset} />{/snippet}
    </svelte:boundary>

    <aside>
        <svelte:boundary>
            <RelatedPosts {slug} />
            {#snippet pending()}<RelatedSkeleton />{/snippet}
            {#snippet failed()}<p>Related posts unavailable.</p>{/snippet}
        </svelte:boundary>
    </aside>
</main>
```

## Reusable wrapper

When the same pending/failed UI repeats, wrap it once. See `references/patterns.md` for an `AsyncBoundary` component with default snippets, logging via `onerror`, and a11y built in.

## Other query flavors (brief)

- `query.batch(schema, fn)`: collects calls in the same macrotask into one server call; use for per-item lookups in `{#each}`. The server fn receives an array of args and returns `(arg, index) => result`.
- `query.live(...)`: streams updates from an async generator; `await` returns the first value on SSR and the client stays connected while in use. Expose `.connected` / `.reconnect()`. Never cache live responses in a service worker.
- `prerender(...)`: build-time data for rarely-changing public content; never use for private data.
- Non-await access: a query also exposes `loading`, `error`, `current`. Use only when you need manual control (e.g. inside `.svelte.ts` logic); in components prefer the boundary.

## Svelte 5 conventions to keep

- Runes (`$state`, `$derived`, `$props`), no `export let`, no stores for local state.
- Reactive args: `{#each await getPosts({ page }) as p (p.id)}` or `const post = $derived(await getPost(slug))` inside the child component under the boundary.
- Key every `{#each}`; use `onclick` not `on:click`; snippets not slots.
- Use `$derived`, not `$effect`, to compute from fetched data.
- Accessibility: `role="status"`/`aria-busy` for pending, `role="alert"` for failures, a real `<button>` for retry, skeletons that match final dimensions.

## Migrating from load functions / `{#await}`

| Before                                                          | After                                                                                        |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `+page.server.ts` `load()` returning `{ posts }` + `data.posts` | `getPosts` query in `.remote.ts`; `await getPosts()` in the component                        |
| `{#await promise}…{:then}…{:catch}`                             | `<svelte:boundary>` + `pending` / `failed` snippets                                          |
| `onMount(fetch…)` + `loading`/`error` `$state`                  | `await` in markup; boundary handles both states                                              |
| `invalidate('x')` / `invalidateAll()`                           | `getPosts().refresh()` (or automatic after `form` submit)                                    |
| Streaming promises from `load`                                  | Boundary `pending` + `await` (note: remote functions don't stream SSR like load promises do) |

## Checklist

- [ ] Both experimental flags on; query lives in a `*.remote.ts` file with a schema for any argument
- [ ] Every `await` has a `<svelte:boundary>` ancestor (not just a sibling/same-script await)
- [ ] `pending` snippet provided (skeleton sized like final content)
- [ ] `failed(error, reset)` provided with a retry button; message narrowed from `unknown`
- [ ] Boundaries scoped per independent region; `+error.svelte` as backstop
- [ ] Subsequent-load indicator uses `$effect.pending()` where needed
- [ ] SEO/above-the-fold content considered re: SSR (pending boundary = server renders only the pending snippet)
- [ ] No sequential awaits in `<script>` that could run in parallel; `query.batch` for per-item lookups
- [ ] After mutations, targeted `.refresh()` (or rely on form's default invalidation)
- [ ] Tell the user remote functions and async Svelte are experimental
