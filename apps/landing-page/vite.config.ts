import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig, lazyPlugins } from "vite-plus";
import { loadRootEnv } from "@fitness/db";
import path from "node:path";

export default defineConfig({
    envDir: path.resolve(import.meta.dirname, "../.."),
    // Workspace packages export TypeScript source, so they must be bundled into
    // the Node server instead of being externalized into node_modules.
    ssr: {
        // Bundle workspace source packages and Svelte component libraries so the
        // Node server never imports TypeScript or .svelte files from node_modules.
        noExternal: [/^@fitness\//, "@hugeicons/svelte"],
    },
    server: {
        // Listen on the LAN too, so the apps can be opened on a phone
        // (http://<lan-ip>:5173), matching the URLs in the root .env.
        host: true,
        port: 5173,
        fs: {
            allow: [path.resolve(import.meta.dirname, "../..")],
        },
    },
    plugins: lazyPlugins(() => [
        loadRootEnv(path.resolve(import.meta.dirname, "../..")),
        tailwindcss(),
        sveltekit({
            compilerOptions: {
                // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
                runes: ({ filename }) => (filename.split(/[/\\]/).includes("node_modules") ? undefined : true),
                experimental: { async: true },
            },

            experimental: { remoteFunctions: true },
            // Node server output for the Docker deployment.
            // See https://svelte.dev/docs/kit/adapter-node
            adapter: adapter(),
            // read $app/env/* variables from the monorepo root .env
            env: { dir: path.resolve(import.meta.dirname, "../..") },
        }),
    ]),
});
