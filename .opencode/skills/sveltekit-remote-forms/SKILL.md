---
name: sveltekit-remote-forms
description: Build forms in SvelteKit using the `form` remote function (`$app/server`, `.remote.ts` files) together with modern Svelte 5 best practices (runes, snippets, accessible markup, progressive enhancement). Use this skill whenever the user wants to create, refactor, or debug a form in SvelteKit or Svelte 5 — login/register, contact, settings, CRUD/edit forms, multi-step forms, file uploads, repeated inline forms, optimistic updates — or mentions remote functions, `form()`, `.remote.ts`, `fields.x.as(...)`, `preflight`, `enhance`, Standard Schema/Zod/Valibot validation in SvelteKit, or migrating from `+page.server.ts` form actions / `use:enhance` / superforms to remote functions. Use it even if the user just says "add a form" in a SvelteKit project and does not name the API.
---

# SvelteKit forms with remote functions

Write forms with the `form` remote function (experimental, SvelteKit ≥ 2.27) and Svelte 5 idioms. A remote form is one server-side definition (schema + handler) that the component spreads onto `<form>`. It works without JavaScript and is progressively enhanced when JS is available.

The API is experimental and moves quickly. If the user's SvelteKit version is unusual, or you're unsure about an API detail, check https://svelte.dev/docs/kit/remote-functions before guessing.

## Workflow

1. **Check the project setup** (see Setup). Don't assume the flags are on; look at `package.json`, `vite.config.*` / `svelte.config.js`.
2. **Design the schema first.** Fields, types, defaults, messages. Put it in a shared module if the client needs it for `preflight`.
3. **Write the `.remote.ts` file**: `form(schema, handler)`.
4. **Write the component**: spread the form, bind fields with `.as(...)`, render issues, handle pending/result.
5. **Run through the checklist** at the bottom before presenting code.

For less common needs (file uploads, arrays, multiple submit buttons, `for(id)` lists, single-flight refreshes, optimistic UI, auth), read `references/patterns.md`.

## Setup

Remote functions require two experimental flags. Where they live depends on the SvelteKit version.

**SvelteKit 2.62+ / 3 (vite.config):**

```ts
// vite.config.ts
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        sveltekit({
            compilerOptions: { experimental: { async: true } },
            experimental: { remoteFunctions: true },
        }),
    ],
});
```

**SvelteKit 2.x with `svelte.config.js`:**

```js
export default {
    compilerOptions: { experimental: { async: true } },
    kit: { experimental: { remoteFunctions: true } },
};
```

- `async` enables `await` in components (needed for `await query()` in markup). Plain forms work without awaiting, but you'll almost always want it alongside queries.
- Any `await` in markup must be inside a `<svelte:boundary>` (with `pending`/`failed` snippets) or a parent that has one.
- A schema library implementing Standard Schema is needed: Valibot or Zod.

## Core pattern

**1. Schema** (shared module, importable from client and server; you can't export a schema from a `.remote.ts` file):

```ts
// src/routes/contact/schema.ts
import * as v from "valibot";

export const contactSchema = v.object({
    name: v.pipe(v.string(), v.nonEmpty("Please enter your name")),
    email: v.pipe(v.string(), v.email("Enter a valid email")),
    message: v.pipe(v.string(), v.minLength(10, "Tell us a bit more (10+ characters)")),
    subscribe: v.optional(v.boolean(), false), // unchecked checkboxes are absent: needs a default
});
```

**2. Remote form** (server-only code runs here):

```ts
// src/routes/contact/data.remote.ts
import { form } from "$app/server";
import { invalid } from "@sveltejs/kit";
import { contactSchema } from "./schema";
import * as db from "$lib/server/db";

export const sendMessage = form(contactSchema, async (data, issue) => {
    if (await db.isBlocked(data.email)) {
        invalid(issue.email("This address cannot be used")); // field-level, server-only check
    }
    await db.saveMessage(data);
    return { success: true }; // available as sendMessage.result
});
```

**3. Component:**

```svelte
<!-- src/routes/contact/+page.svelte -->
<script lang="ts">
    import { sendMessage } from "./data.remote";
    import { contactSchema } from "./schema";

    const { name, email, message, subscribe } = sendMessage.fields;
</script>

<form {...sendMessage.preflight(contactSchema)} oninput={() => sendMessage.validate()}>
    <label>
        Name
        <input {...name.as("text")} autocomplete="name" />
    </label>
    {#each name.issues() ?? [] as issue}
        <p class="error" role="alert">{issue.message}</p>
    {/each}

    <label>
        Email
        <input {...email.as("email")} autocomplete="email" />
    </label>
    {#each email.issues() ?? [] as issue}
        <p class="error" role="alert">{issue.message}</p>
    {/each}

    <label>
        Message
        <textarea {...message.as("text")}></textarea>
    </label>
    {#each message.issues() ?? [] as issue}
        <p class="error" role="alert">{issue.message}</p>
    {/each}

    <label>
        <input {...subscribe.as("checkbox")} /> Send me updates
    </label>

    <button disabled={!!sendMessage.pending}>
        {sendMessage.pending ? "Sending…" : "Send"}
    </button>
</form>

{#if sendMessage.result?.success}
    <p role="status">Thanks, we'll be in touch.</p>
{/if}
```

Notes on what's happening:

- `{...sendMessage}` supplies `method`, `action` and the enhancement attachment. Without JS it posts and reloads; with JS it submits via fetch.
- `.as('text' | 'email' | 'number' | 'checkbox' | 'radio' | 'select' | 'select multiple' | 'file' | 'password' | 'hidden' | 'submit' | …)` returns `name`, `type`, `value`, `aria-invalid`. Always spread it; never hand-write `name`.
- `issues()` returns `undefined` when valid or not yet validated. Use `?? []` when iterating.
- `preflight(schema)` runs client-side validation and blocks the request if it fails. It cannot do server-only checks (DB uniqueness); those use `invalid(issue.field(...))` in the handler.
- `validate()` in `oninput`/`onchange` gives live feedback; by default, untouched fields are ignored. Use `validate({ includeUntouched: true })` to check everything.

## Rules that prevent common bugs

**Schema & data**

- Unchecked checkboxes and empty multi-selects are _absent_ from FormData. Use `v.optional(v.boolean(), false)` / `z.boolean().default(false)` and `v.optional(v.array(...), [])`. A bare `v.boolean()` will fail validation when unchecked.
- Numbers and booleans are coerced from strings by SvelteKit, but only when you use `.as('number')` / `.as('checkbox')` (it prefixes names with `n:` / `b:`). Never hand-write `name="age"`.
- Radio and checkbox-group inputs need the option value as the second argument: `field.as('radio', option)`, `field.as('checkbox', tag)`. For pre-checked state add a third arg: `.as('checkbox', tag, selected.includes(tag))`.
- `submit` and `hidden` inputs also require a value: `.as('hidden', id)`.
- Prefix sensitive field names with an underscore (`_password`, `_cardNumber`) so they are not echoed back into the page when a no-JS submission fails validation.

**Server handler**

- `redirect()` and `error()` throw. Never wrap them in `try/catch` without rethrowing, or SvelteKit can't handle them.
- Use `invalid('message')` for form-level problems and `invalid(issue.field('message'))` for field-level ones (needs @sveltejs/kit ≥ 2.47.3).
- Remote functions are public HTTP endpoints. Do the auth check _inside_ the handler (via `getRequestEvent()` from `$app/server`), not only in the UI.
- Return a plain serializable object (devalue handles `Date`, `Map`, etc.) for `form.result`. `result` is ephemeral: it disappears on resubmit, navigation, or reload.

**Refreshing data**

- By default a successful submit invalidates _all_ queries and load functions. That's safe but wasteful. If you call `query.refresh()`/`.set()` anywhere in the handler, only those are updated instead (single-flight mutation). Prefer this when the handler knows what changed. See `references/patterns.md`.

**Customizing submit behavior**

- `form.enhance(async (form) => { ... })` replaces the default submit behavior. Inside you must call `await form.submit()`, and you must call `form.element.reset()` yourself if you want the inputs cleared; enhance does not auto-reset.
- `form.submit()` resolves to `true` on success and `false` if validation failed. It throws on unexpected errors.

## Svelte 5 practices to apply in form components

- **Runes only**: `$state`, `$derived`, `$props`, `$bindable`. No `export let`, no `$:`, no `writable` stores for local state.
- **Don't mirror form state yourself.** The form object already tracks values, issues, and pending. Read `fields.x.value()` instead of keeping a parallel `$state`. Use `$derived` for computed display values (e.g. character counts), not `$effect`.
- **Avoid `$effect` for syncing**. If you reach for `$effect` to copy a value somewhere, it's almost always a `$derived` or an event handler.
- **Event attributes**, not directives: `onclick`, `oninput`, `onsubmit` (not `on:click`).
- **Keyed `{#each}`** for dynamic lists (`{#each items as item (item.id)}`), especially when each item has its own form instance.
- **Snippets over slots** for reusable markup; extract a small `Field` component when the label/input/error block repeats (see `references/patterns.md`).
- **Accessibility**: every input has a visible `<label>`; errors are rendered near the field with `role="alert"` (or `aria-live`); keep `aria-invalid` from `.as()` (don't override it); link errors with `aria-describedby` for complex forms; set `autocomplete` tokens; use a real `<button>` (default type submit); disable the button via `pending`, not by removing it.
- **Progressive enhancement**: don't depend on JS-only behavior for correctness. Anything required for the form to work should work with the plain `{...form}` spread. Use `enhance` for polish only.
- **Scoped CSS**: style invalid state with `[aria-invalid='true']` rather than a JS class.

## Choosing between form, command, and query

- `form`: user-submitted data from `<form>`. Default choice; degrades without JS.
- `command`: programmatic writes not tied to a form (like button, toggle). Needs JS. Prefer `form` where possible.
- `query`: reads. Forms often pair with a query for initial data (`await getPost(id)` → pass values to `.as('text', post.title)`).

## Migrating from form actions / superforms

| Before                                         | After                                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `+page.server.ts` `actions` + `fail(400, ...)` | `.remote.ts` `form(schema, handler)`; validation failures come from the schema or `invalid()` |
| `use:enhance`                                  | Built in; customize with `form.enhance(...)`                                                  |
| `export let form` / `data.form`                | `form.result`, `form.fields.x.issues()`, `form.pending`                                       |
| `name="email"` + `value={form?.email}`         | `{...fields.email.as('email')}`                                                               |
| superforms `$form`, `$errors`                  | `fields.x.value()`, `fields.x.issues()`                                                       |
| `invalidateAll()` after submit                 | Automatic, or targeted `query.refresh()` in handler                                           |

## Pre-flight checklist

- [ ] Both experimental flags enabled; `await` in markup is under a `<svelte:boundary>`
- [ ] File is named `*.remote.ts` and lives under `src/` (not in a `server/` dir)
- [ ] Schema lives in a shared module (not exported from `.remote.ts`)
- [ ] Checkbox/array fields have schema defaults
- [ ] Every input uses `{...field.as(type)}` (with a value arg for radio/checkbox-group/hidden/submit)
- [ ] Issues rendered per field; submit button reflects `pending`
- [ ] Sensitive fields underscore-prefixed
- [ ] Auth and authorization checked inside the handler
- [ ] `redirect`/`error`/`invalid` not swallowed by a `try/catch`
- [ ] Refresh strategy chosen (default invalidate-all, or explicit `refresh()`/`set()`)
- [ ] Svelte 5 idioms: runes, `onclick`-style events, keyed each, labels and `role="alert"`
- [ ] Mention to the user that remote functions are experimental and may change
