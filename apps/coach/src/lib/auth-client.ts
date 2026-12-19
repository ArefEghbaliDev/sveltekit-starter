import { createAuthClient } from "better-auth/svelte";
import { AUTH_URL } from "$app/env/public";

export const authClient = createAuthClient({
    baseURL: AUTH_URL,
    fetchOptions: { credentials: "include" },
});
