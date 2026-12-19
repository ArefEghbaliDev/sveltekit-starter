import { svelteKitHandler } from "better-auth/svelte-kit";
import { building } from "$app/env";
import type { Handle } from "@sveltejs/kit/hooks";
import { error, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { coach, getDb, trainee } from "@fitness/db";
import { AUTH_URL } from "$app/env/public";
import { COACH_APP_URL } from "$app/env/private";
import { auth } from "#lib/auth.ts";

// Routes that must keep working without a session (auth endpoints, assets, offline fallback)
const PUBLIC_PATH_PREFIXES = ["/api", "/_app", "/offline"];

function isPublicPath(pathname: string): boolean {
    return PUBLIC_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Client-side navigations fetch `<page>/__data.json`; those must be redirected by a load function. */
function isDataRequest(pathname: string): boolean {
    return pathname.endsWith("__data.json");
}

function isBanPage(pathname: string): boolean {
    return pathname === "/ban" || pathname === "/ban/__data.json";
}

async function getTraineeRow(traineeId: string) {
    const [row] = await getDb()
        .select({ isSuspended: trainee.is_suspended })
        .from(trainee)
        .where(eq(trainee.id, traineeId))
        .limit(1);

    return row;
}

async function isCoach(userId: string): Promise<boolean> {
    const [row] = await getDb().select({ id: coach.id }).from(coach).where(eq(coach.id, userId)).limit(1);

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
        redirect(303, new URL("/login", AUTH_URL), { external: true });
    }

    if (session) {
        const pathname = event.url.pathname;

        // Static app files (assets, manifest, version) and the offline fallback
        // stay available while suspended; remote function endpoints do not.
        const isStaticOrOffline =
            (pathname.startsWith("/_app/") && !pathname.startsWith("/_app/remote/")) ||
            pathname === "/offline" ||
            pathname.startsWith("/offline/");

        if (!isStaticOrOffline) {
            const traineeRow = await getTraineeRow(session.user.id);
            const dataRequest = isDataRequest(pathname);
            const isDataEndpoint = pathname.startsWith("/_app/remote/") || pathname.startsWith("/api/");
            const isAuthEndpoint = pathname === "/api/auth" || pathname.startsWith("/api/auth/");

            if (!traineeRow) {
                // A signed-in coach in the trainee app belongs in the coach app.
                if (await isCoach(session.user.id)) {
                    // Remote functions and API endpoints get a hard block. Auth
                    // endpoints stay reachable to manage the session.
                    if (isDataEndpoint) {
                        if (!isAuthEndpoint) error(403, "این حساب به برنامه ورزشکار دسترسی ندارد");
                    } else if (!dataRequest) {
                        // Data requests are redirected by the layout guard instead:
                        // the client can only follow a redirect that is part of the data payload.
                        redirect(303, COACH_APP_URL, { external: true });
                    }
                }
            } else if (isBanPage(pathname)) {
                // The ban page is the only page a suspended trainee may see.
                if (!traineeRow.isSuspended && !dataRequest) redirect(303, "/");
            } else if (traineeRow.isSuspended) {
                // Remote functions and API endpoints get a hard block. Auth
                // endpoints stay reachable to manage the session.
                if (isDataEndpoint) {
                    if (!isAuthEndpoint) error(403, "حساب شما توسط مربی مسدود شده است");
                } else if (!dataRequest) {
                    // Data requests are redirected by the layout guard instead: the
                    // client can only follow a redirect that is part of the data payload.
                    redirect(303, "/ban");
                }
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
