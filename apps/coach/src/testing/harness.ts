// SvelteKit does not publish types for its internal server entry point.
// @ts-expect-error -- with_request_store is only available at runtime.
import { with_request_store } from "@sveltejs/kit/internal/server";

export type TestUser = { id: string; name?: string };

/** Minimal RequestEvent shape used by the remote functions under test. */
export function testEvent(user: TestUser | null, method: "GET" | "POST" = "GET", subscriptionActive = true) {
    const cookieJar = new Map<string, string>();

    return {
        locals: {
            user,
            session: user ? { id: "test-session", userId: user.id } : null,
            subscriptionActive,
        },
        request: new Request("http://localhost/", { method }),
        url: new URL("http://localhost/"),
        params: {},
        route: { id: "/" },
        setHeaders: () => {},
        cookies: {
            get: (name: string) => cookieJar.get(name),
            getAll: () => [...cookieJar].map(([name, value]) => ({ name, value })),
            set: (name: string, value: string) => cookieJar.set(name, value),
            delete: (name: string) => cookieJar.delete(name),
            serialize: () => "",
        },
    };
}

/**
 * Runs a remote function as the given user (or anonymously) with the real
 * SvelteKit remote runtime and a fresh request-scoped cache. Use `POST` for
 * commands and forms, `GET` for queries.
 */
export function asUser<T>(user: TestUser | null, fn: () => T, method: "GET" | "POST" = "GET", subscriptionActive = true): T {
    return with_request_store(
        {
            event: testEvent(user, method, subscriptionActive),
            state: { remote: { data: new Map() } },
        } as never,
        fn,
    );
}

type LiveRun = (event: ReturnType<typeof testEvent>, state: unknown, ...args: unknown[]) => AsyncIterable<unknown>;

/**
 * Opens a `query.live` remote function's stream directly, bypassing HTTP.
 * Returns an async iterator over its yields plus an `abort()` that ends the
 * underlying request (and with it the live subscription). The first
 * `iterator.next()` is the initial value; later values arrive when the
 * handler yields again.
 */
export function openLiveStream<T>(remoteQuery: unknown, user: TestUser, args: unknown[] = [], subscriptionActive = true) {
    const controller = new AbortController();
    const event = testEvent(user, "GET", subscriptionActive);
    event.request = new Request("http://localhost/", {
        method: "GET",
        signal: controller.signal,
    });

    const run = (remoteQuery as { __: { run: LiveRun } }).__.run;
    const stream = with_request_store({ event, state: { remote: { data: new Map() } } } as never, () =>
        run(event, { remote: { data: new Map() } }, ...args),
    );

    return {
        iterator: (stream as AsyncIterable<T>)[Symbol.asyncIterator]() as AsyncIterator<T>,
        abort: () => controller.abort(),
    };
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Awaits the next live yield, calling `notify` repeatedly until it arrives
 * (absorbs the race where a notification fires before the handler has
 * subscribed). Throws after `timeoutMs` or if the stream ends.
 */
export async function nextLiveValue<T>(iterator: AsyncIterator<T>, notify: () => Promise<void>, timeoutMs = 10_000): Promise<T> {
    const pending = iterator.next();
    const deadline = Date.now() + timeoutMs;

    for (;;) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error("timed out waiting for live update");

        const result = await Promise.race([pending, delay(Math.min(200, remaining)).then(() => null)]);
        if (result) {
            if (result.done) throw new Error("live stream ended unexpectedly");
            return result.value;
        }

        await notify();
    }
}

/** Stand-in for the `issue` argument SvelteKit passes to form handlers. */
function issueProxy(): never {
    const make = (): unknown =>
        new Proxy((message: string) => ({ message }), {
            get: () => make(),
        });

    return make() as never;
}

type FormValue = string | number | boolean | File | null | undefined | FormValue[] | { [key: string]: FormValue };

/** Mirrors SvelteKit's form input naming (`a.b`, `list[0]`, `n:`/`b:` coercion). */
function appendFormValue(data: FormData, value: FormValue, path: string): void {
    if (value === null || value === undefined) return;

    if (value instanceof File) {
        data.set(path, value);
    } else if (Array.isArray(value)) {
        value.forEach((item, index) => appendFormValue(data, item, `${path}[${index}]`));
    } else if (typeof value === "object") {
        for (const [key, item] of Object.entries(value)) {
            appendFormValue(data, item, path ? `${path}.${key}` : key);
        }
    } else if (typeof value === "number") {
        data.set(`n:${path}`, String(value));
    } else if (typeof value === "boolean") {
        data.set(`b:${path}`, String(value));
    } else {
        data.set(path, value);
    }
}

export function formDataOf(input: Record<string, FormValue>): FormData {
    const data = new FormData();

    for (const [key, value] of Object.entries(input)) appendFormValue(data, value, key);

    return data;
}

/**
 * Submits a `form(...)` remote function like the generated endpoint would:
 * the request carries the form data and the handler runs inside a request store.
 */
export function asForm<R>(
    user: TestUser | null,
    remoteForm: { __: { fn: (...args: never[]) => Promise<R> } },
    input: Record<string, FormValue>,
): Promise<R> {
    const data = formDataOf(input);
    const event = testEvent(user, "POST");
    event.request = new Request("http://localhost/", { method: "POST", body: data });

    return with_request_store({ event, state: { remote: { data: new Map() } } } as never, () =>
        remoteForm.__.fn(event as never, issueProxy(), data as never),
    );
}
