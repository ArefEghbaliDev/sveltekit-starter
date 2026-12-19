// See https://svelte.dev/docs/kit/types#app.d.ts

import "@unplugin-pwa/core/client";
import type { Session, User } from "better-auth";

// for information about these interfaces
declare global {
    namespace App {
        // interface Error {}
        interface Locals {
            session?: Session;
            user?: User & { phoneNumber: string };
            subscriptionActive?: boolean;
        }
        // interface PageData {}
        // interface PageState {}
        // interface Platform {}
    }
}

export {};
