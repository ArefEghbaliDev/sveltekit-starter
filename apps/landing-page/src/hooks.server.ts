import type { Handle } from "@sveltejs/kit/hooks";
import { building, dev } from "$app/env";
import { COACH_APP_URL, TRAINEE_APP_URL } from "$app/env/private";
import { AUTH_URL } from "$app/env/public";
import { auth } from "#lib/server/auth.ts";
import { svelteKitHandler } from "better-auth/svelte-kit";

// Env origins included so dev also works over the LAN (root .env URLs).
const DEV_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    AUTH_URL,
    COACH_APP_URL,
    TRAINEE_APP_URL,
];
const PROD_ORIGINS = [COACH_APP_URL, TRAINEE_APP_URL];

function corsHeaders(origin: string): Record<string, string> {
    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
    };
}

const handleBetterAuth: Handle = async ({ event, resolve }) => {
    const origin = event.request.headers.get("origin");
    const allowedOrigins = building ? [] : dev ? DEV_ORIGINS : PROD_ORIGINS;
    const allowedOrigin = origin && allowedOrigins.includes(origin) ? origin : null;

    if (allowedOrigin) {
        const requestedHeaders = event.request.headers.get("access-control-request-headers");

        if (event.request.method === "OPTIONS") {
            return new Response(null, {
                status: 204,
                headers: {
                    ...corsHeaders(allowedOrigin),
                    "Access-Control-Allow-Headers": requestedHeaders ?? "Content-Type, Authorization",
                    "Access-Control-Max-Age": "86400",
                },
            });
        }
    }

    const session = await auth.api.getSession({ headers: event.request.headers });

    if (session) {
        event.locals.session = session.session;
        event.locals.user = session.user;
    }

    const response = await svelteKitHandler({ event, resolve, auth, building });

    if (allowedOrigin) {
        const headers = corsHeaders(allowedOrigin);
        for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
        }
    }

    return response;
};

export const handle: Handle = handleBetterAuth;
