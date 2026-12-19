import { redirect, type RequestHandler } from "@sveltejs/kit";
import { auth } from "#lib/server/auth.ts";

// Signs out the current session when visited (including links/images, which is
// acceptable here: the worst case is a forced logout, no data exposure).
export const GET: RequestHandler = async ({ request }) => {
    // Idempotent: visiting while already signed out still lands on the index.
    await auth.api.signOut({ headers: request.headers }).catch(() => {});
    redirect(303, "/");
};
