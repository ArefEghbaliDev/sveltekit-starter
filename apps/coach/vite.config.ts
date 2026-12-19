import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import adapter from "@sveltejs/adapter-node";
import { withPwa } from "@vite-pwa/sveltekit";
import { lazyPlugins } from "vite-plus";
import { loadRootEnv } from "@fitness/db";
import { readFileSync } from "node:fs";
import path from "node:path";

// One version for every app, bumped in the root package.json on release.
const VERSION = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../package.json"), "utf8")).version as string;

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
        // (http://<lan-ip>:5174), matching the URLs in the root .env.
        host: true,
        port: 5174,
        fs: {
            allow: [path.resolve(import.meta.dirname, "../..")],
        },
    },
    plugins: lazyPlugins(() => [
        loadRootEnv(path.resolve(import.meta.dirname, "../..")),
        tailwindcss(),
        ...withPwa(
            {
                compilerOptions: {
                    // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
                    runes: ({ filename }) => (filename.split(/[/\\]/).includes("node_modules") ? undefined : true),
                    experimental: { async: true },
                },

                // Node server output for the Docker deployment.
                // See https://svelte.dev/docs/kit/adapter-node
                adapter: adapter(),
                // read $app/env/* variables from the monorepo root .env
                env: { dir: path.resolve(import.meta.dirname, "../..") },
                experimental: { remoteFunctions: true },
                version: { name: VERSION },
            },
            {
                // SvelteKit renders <head> itself and `app.html` links the manifest.
                injectRegister: false,
                registerType: "prompt",
                kit: { includeVersionFile: true },
                manifest: {
                    name: "GymLab Coach",
                    short_name: "GymLab Coach",
                    description: "مدیریت ورزشکار‌ها و ساخت برنامه تمرینی و غذایی",
                    id: "/",
                    start_url: "/",
                    scope: "/",
                    display: "standalone",
                    orientation: "portrait",
                    lang: "fa",
                    dir: "rtl",
                    theme_color: "#101210",
                    background_color: "#101210",
                    icons: [
                        {
                            src: "icons/pwa-192x192.png",
                            sizes: "192x192",
                            type: "image/png",
                            purpose: "any",
                        },
                        {
                            src: "icons/pwa-512x512.png",
                            sizes: "512x512",
                            type: "image/png",
                            purpose: "any",
                        },
                        {
                            src: "icons/pwa-maskable-512x512.png",
                            sizes: "512x512",
                            type: "image/png",
                            purpose: "maskable",
                        },
                    ],
                },
                generateSW: {
                    cacheId: `gymlab-coach-${VERSION}`,
                    globPatterns: ["client/**/*.{js,css,ico,woff,woff2,webmanifest}", "client/icons/**/*.png"],
                    // The plugin always appends a `prerendered/**` pattern, but these
                    // apps render every page on the server, so it never matches.
                    globStrict: false,
                    // Pages are rendered by adapter-node, so there is no app shell to fall back to.
                    navigateFallback: undefined,
                },
                devOptions: { enabled: false },
            },
        ),
    ]),
    test: {
        expect: { requireAssertions: true },
        projects: [
            {
                extends: "./vite.config.ts",
                test: {
                    name: "client",
                    browser: {
                        enabled: true,
                        provider: playwright(),
                        instances: [{ browser: "chromium", headless: true }],
                    },
                    include: ["src/**/*.svelte.{test,spec}.{js,ts}"],
                    exclude: ["src/lib/server/**"],
                },
            },

            {
                extends: "./vite.config.ts",
                test: {
                    name: "server",
                    environment: "node",
                    include: ["src/**/*.{test,spec}.{js,ts}"],
                    exclude: ["src/**/*.svelte.{test,spec}.{js,ts}"],
                    setupFiles: ["./src/testing/setup.ts"],
                    // Integration tests share one database.
                    fileParallelism: false,
                },
            },
        ],
    },
});
