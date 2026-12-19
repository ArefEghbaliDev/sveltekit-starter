# Remote form patterns

Contents

1. Edit form pre-filled from a query
2. Reusable `Field` component
3. File uploads
4. Arrays and nested objects
5. Radio, checkbox groups, selects
6. Multiple submit buttons
7. Many instances of one form (`for(id)`)
8. Custom submit with `enhance` (toast, reset, optimistic)
9. Single-flight refreshes (server-driven and client-requested)
10. Auth inside a form handler
11. Forms with no input (logout, delete)
12. Debugging tips

---

## 1. Edit form pre-filled from a query

Pass the existing value as the second argument to `.as(...)`. It sets the rendered value _and_ the value restored on `reset()`.

```ts
// posts.remote.ts
import { form, query } from "$app/server";
import { error } from "@sveltejs/kit";
import * as v from "valibot";
import { postSchema } from "./schema";
import * as db from "$lib/server/db";

export const getPost = query(v.string(), async (id) => {
    const post = await db.getPost(id);
    if (!post) error(404, "Not found");
    return post;
});

export const updatePost = form(postSchema, async (data) => {
    await db.updatePost(data.id, data);
    await getPost(data.id).refresh(); // only refresh what changed
});
```

```svelte
<script lang="ts">
    import { getPost, updatePost } from "../posts.remote";
    import { page } from "$app/state";

    const post = $derived(await getPost(page.params.id));
    const { id, title, body } = updatePost.fields;
</script>

<svelte:boundary>
    <form {...updatePost}>
        <input {...id.as("hidden", post.id)} />
        <label>Title <input {...title.as("text", post.title)} /></label>
        <label>Body <textarea {...body.as("text", post.body)}></textarea></label>
        <button disabled={!!updatePost.pending}>Save</button>
    </form>

    {#snippet pending()}<p>Loading…</p>{/snippet}
    {#snippet failed(error, reset)}<p>
            Couldn't load. <button onclick={reset}>Retry</button>
        </p>{/snippet}
</svelte:boundary>
```

Avoid calling `fields.set(...)` at the top of the script to seed values; the `.as(type, value)` form is the supported way and stays reactive to new data. Never trust a hidden `id` for authorization: re-check ownership in the handler.

## 2. Reusable `Field` component

Repeated label/input/error markup is a good place for a small component. Passing the field object keeps `.as()` (and therefore `name`, `value`, `aria-invalid`) in charge.

```svelte
<!-- lib/components/Field.svelte -->
<script lang="ts">
    let {
        label,
        field,
        type = "text",
        hint,
        ...rest
    }: {
        label: string;
        field: {
            as: (type: any) => Record<string, unknown>;
            issues: () => { message: string }[] | undefined;
        };
        type?: string;
        hint?: string;
        [key: string]: unknown;
    } = $props();

    const uid = $props.id();
    const msgId = $derived(`${uid}-msg`);
</script>

<div class="field">
    <label for={uid}>{label}</label>
    <input {...field.as(type)} {...rest} id={uid} aria-describedby={msgId} />
    <div id={msgId}>
        {#if hint}<small>{hint}</small>{/if}
        {#each field.issues() ?? [] as issue}
            <p class="error" role="alert">{issue.message}</p>
        {/each}
    </div>
</div>
```

Usage:

```svelte
<Field label="Email" field={sendMessage.fields.email} type="email" autocomplete="email" />
```

Spreading `{...rest}` after `.as()` lets callers add `autocomplete`, `placeholder`, etc. Don't pass `name`, `value`, or `aria-invalid` through `rest`, since `.as()` owns those. Textareas and selects need their own element, so make a sibling component or a snippet prop rather than a `type="textarea"` hack.

## 3. File uploads

Add `enctype="multipart/form-data"` and use `v.file()` / `z.instanceof(File)`. File inputs can't be pre-populated.

```ts
export const upload = form(
    v.object({
        title: v.pipe(v.string(), v.nonEmpty()),
        photo: v.pipe(
            v.file("Choose a file"),
            v.maxSize(5 * 1024 * 1024, "Max 5 MB"),
            v.mimeType(["image/jpeg", "image/png", "image/webp"], "JPEG, PNG or WebP only"),
        ),
    }),
    async ({ title, photo }) => {
        /* photo is a File */
    },
);
```

```svelte
<form {...upload} enctype="multipart/form-data">
    <input {...upload.fields.title.as("text")} />
    <input {...upload.fields.photo.as("file")} accept="image/*" />
    <button>Upload</button>
</form>
```

Always validate type and size on the server; `accept` is only a UX hint.

## 4. Arrays and nested objects

Names use JS object notation (`info.height`, `tags[0]`). Quoted keys (`obj['a-b']`) are not supported, so use identifier-safe field names.

```svelte
<script lang="ts">
    const { name, info, attributes } = createProfile.fields;
</script>

<input {...name.as("text")} />
<input {...info.height.as("number")} />
<input {...info.likesDogs.as("checkbox")} />
<!-- schema: v.optional(v.boolean(), false) -->
{#each [0, 1, 2] as i}
    <input {...attributes[i].as("text")} />
{/each}
```

For dynamic add/remove rows, keep the row _count_ in `$state` and render `attributes[i]` for each index; don't maintain parallel value state.

## 5. Radio, checkbox groups, selects

```svelte
{#each options as os}
    <label><input {...survey.fields.os.as("radio", os)} /> {os}</label>
{/each}

{#each langs as lang}
    <label><input {...survey.fields.languages.as("checkbox", lang)} /> {lang}</label>
{/each}

<select {...survey.fields.os.as("select")}>
    {#each options as os}<option>{os}</option>{/each}
</select>

<select {...survey.fields.languages.as("select multiple")}>…</select>
```

Schema for groups: `v.picklist(options)` for radio; `v.optional(v.array(v.picklist(langs)), [])` for checkbox group / multi-select. Define the option arrays `as const` in a shared constants file so UI and schema stay in sync.

## 6. Multiple submit buttons

Add an `action` field to the schema and bind each button:

```svelte
<button {...auth.fields.action.as("submit", "login")}>Log in</button>
<button {...auth.fields.action.as("submit", "register")}>Register</button>
```

```ts
form(v.object({ username: v.string(), _password: v.string(), action: v.picklist(['login', 'register']) }),
  async ({ username, _password, action }) => { action === 'login' ? … : … });
```

## 7. Many instances of one form (`for(id)`)

Each `for(id)` call is an isolated instance with its own pending/issues/result.

```svelte
{#each await getTodos() as todo (todo.id)}
    {@const modify = modifyTodo.for(todo.id)}
    <form {...modify}>
        <input {...modify.fields.description.as("text", todo.description)} />
        <button disabled={!!modify.pending}>Save</button>
    </form>
{/each}
```

`{@const}` must be the direct child of the block. Always key the `{#each}`.

## 8. Custom submit with `enhance`

```svelte
<form {...createPost.enhance(async (form) => {
  try {
    if (await form.submit()) {
      form.element.reset();
      toast.success('Published');
    } else {
      toast.error('Please fix the errors');
    }
  } catch {
    toast.error('Something went wrong');
  }
})}>
```

The callback receives a copy of the form instance (same properties as the original except `enhance`; `form.element` is always defined). `form.submit()` performs the submission directly without re-running the callback, resolving `true` on success and `false` on validation failure. There is no automatic reset when using `enhance`; call `form.element.reset()` yourself.

**Optimistic update** (client requests a refresh and overrides the value meanwhile):

```svelte
<script lang="ts">
  const todos = getTodos();
</script>
<form {...addTodo.enhance(async (form) => {
  await form.submit().updates(
    todos.withOverride((current) => [...current, { text: form.fields.text.value() }])
  );
})}>
```

Pair with `requested(getTodos, N)` on the server (next section); every requested update must be refreshed, set, or ignored or that query will enter an error state.

## 9. Single-flight refreshes

**Server-driven** (handler knows what changed):

```ts
export const createPost = form(postSchema, async (data) => {
    const slug = await db.insert(data);
    void getPosts().refresh(); // safe to drop the promise; the framework awaits it
    redirect(303, `/blog/${slug}`);
});
```

If the external API already returns the fresh value: `getPost(id).set(result)` instead of refetching.

Calling `refresh()` / `set()` anywhere in the handler _replaces_ the default invalidate-everything behavior.

**Client-requested** (server can't know which parameterized instances are on screen):

```ts
import { form, requested } from "$app/server";
export const createPost = form(schema, async (data) => {
    await db.insert(data);
    await requested(getPosts, 5).refreshAll(); // limit is required (DoS guard)
});
```

Client: `await form.submit().updates(getPosts)` (all active instances) or `.updates(getPosts({ filter: 'x' }))` (one instance).

## 10. Auth inside a form handler

Remote functions are reachable by anyone who can see your bundle. Check auth and ownership in the handler:

```ts
import { form, getRequestEvent } from "$app/server";
import { error } from "@sveltejs/kit";

export const deletePost = form(v.object({ id: v.string() }), async ({ id }) => {
    const { locals } = getRequestEvent();
    if (!locals.user) error(401, "Unauthorized");
    const post = await db.getPost(id);
    if (post?.authorId !== locals.user.id) error(403, "Forbidden");
    await db.deletePost(id);
});
```

Factor this into a helper (`requireUser()`) in `$lib/server/auth.ts` and call it at the top of every mutating handler. Cookies set via `getRequestEvent().cookies` work as expected for login flows.

## 11. Forms with no input

For logout/delete buttons you can omit the schema:

```ts
export const logout = form(async () => {
    /* clear session */ redirect(303, "/");
});
```

```svelte
<form {...logout}><button>Log out</button></form>
```

If the action targets a record, include a validated `id` via `.as('hidden', id)` instead.

## 12. Debugging tips

- Field not coerced to number/boolean → you wrote `name=` by hand or skipped `.as('number'|'checkbox')`.
- "Expected boolean, received undefined" on submit → checkbox needs a `default(false)` in schema.
- Issues never appear → `validate()` ignores untouched fields; call `validate({ includeUntouched: true })` or submit once.
- Values lost after a no-JS validation failure → the field name starts with `_` (intentional) or is a file input.
- Handler's `redirect()` seems ignored → it's inside a `try/catch`.
- `await` in markup throws about boundary or experimental → missing `<svelte:boundary>` or `compilerOptions.experimental.async`.
- Can't import schema into the component → it was exported from the `.remote.ts` file; move it to a shared module.
- Everything re-fetches after submit → no explicit `refresh()`/`set()` in the handler (default is invalidate-all).
