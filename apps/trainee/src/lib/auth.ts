import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb, user, session, account, verification } from "@fitness/db";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { getRequestEvent } from "$app/server";
import { AUTH_URL } from "$app/env/public";

export const auth = betterAuth({
    database: drizzleAdapter(getDb(), {
        provider: "pg",
        schema: { user, session, account, verification },
    }),
    baseURL: AUTH_URL,
    plugins: [sveltekitCookies(getRequestEvent)],
});
