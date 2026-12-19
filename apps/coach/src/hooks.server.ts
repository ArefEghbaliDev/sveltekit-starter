import { svelteKitHandler } from "better-auth/svelte-kit";
import { building } from "$app/env";
import type { Handle } from "@sveltejs/kit/hooks";
import { error, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { coach, getDb, trainee } from "@fitness/db";
import { AUTH_URL } from "$app/env/public";
import { TRAINEE_APP_URL } from "$app/env/private";
import { auth } from "#lib/auth.ts";
import { hasActiveSubscription } from "#lib/server/subscription-access.ts";

// Routes that must keep working without a session (auth endpoints, media proxy, assets)
const PUBLIC_PATH_PREFIXES = ["/api", "/_app"];

function isSubscriptionExemptApi(pathname: string): boolean {
    return pathname === "/api/health" || pathname === "/api/auth" || pathname.startsWith("/api/auth/");
}

function isPublicPath(pathname: string): boolean {
    return PUBLIC_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Client-side navigations fetch `<page>/__data.json`; those must be redirected by a load function. */
function isDataRequest(pathname: string): boolean {
    return pathname.endsWith("__data.json");
}

// Static app files (assets, manifest, version) stay available to every
// signed-in user; remote function endpoints do not.
function isStaticAsset(pathname: string): boolean {
    return pathname.startsWith("/_app/") && !pathname.startsWith("/_app/remote/");
}

async function isTrainee(userId: string): Promise<boolean> {
    const [row] = await getDb().select({ id: trainee.id }).from(trainee).where(eq(trainee.id, userId)).limit(1);

    return !!row;
}

export const handle: Handle = async ({ event, resolve }) => {
    const session = await auth.api.getSession({
        headers: event.request.headers,
    });

    // Make session and user available on server
    if (session) {
        event.locals.session = session.session;
        // The phone-number plugin adds this field at runtime, but the base
        // Better Auth user type in this app doesn't include it.
        event.locals.user = session.user as NonNullable<App.Locals["user"]>;
    } else if (!isPublicPath(event.url.pathname)) {
        redirect(303, new URL("/login", AUTH_URL), {
            external: true,
        });
    }

    if (session && !isStaticAsset(event.url.pathname)) {
        const pathname = event.url.pathname;

        const [coachRow] = await getDb().select({ id: coach.id }).from(coach).where(eq(coach.id, session.user.id)).limit(1);

        if (coachRow) {
            event.locals.subscriptionActive = await hasActiveSubscription(session.user.id);

            if (!event.locals.subscriptionActive && pathname.startsWith("/api/") && !isSubscriptionExemptApi(pathname)) {
                error(403, "اشتراک شما منقضی شده است");
            }
        }

        // A signed-in trainee in the coach app belongs in the trainee app.
        if (!coachRow && (await isTrainee(session.user.id))) {
            const isDataEndpoint = pathname.startsWith("/_app/remote/") || pathname.startsWith("/api/");
            const isAuthEndpoint = pathname === "/api/auth" || pathname.startsWith("/api/auth/");

            // Remote functions and API endpoints get a hard block. Auth
            // endpoints stay reachable to manage the session.
            if (isDataEndpoint) {
                if (!isAuthEndpoint) error(403, "این حساب به برنامه مربی دسترسی ندارد");
            } else if (!isDataRequest(pathname)) {
                // Data requests are redirected by the layout guard instead: the
                // client can only follow a redirect that is part of the data payload.
                redirect(303, TRAINEE_APP_URL, { external: true });
            }
        }
    }

    return svelteKitHandler({
        event,
        resolve,
        auth,
        building,
    });
};
