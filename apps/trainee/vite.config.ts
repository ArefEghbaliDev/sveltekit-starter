import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-node";
import { withPwa } from "@vite-pwa/sveltekit";
import { defineConfig, lazyPlugins } from "vite-plus";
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
        // (http://<lan-ip>:5175), matching the URLs in the root .env.
        host: true,
        port: 5175,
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
                    experimental: {
                        async: true,
                    },
                },
                experimental: {
                    remoteFunctions: true,
                },

                // Node server output for the Docker deployment.
                // See https://svelte.dev/docs/kit/adapter-node
                adapter: adapter(),
                version: { name: VERSION },
                // read $app/env/* variables from the monorepo root .env
                env: { dir: path.resolve(import.meta.dirname, "../..") },
                // The offline fallback is not linked from anywhere, so it must be
                // an explicit prerender entry to be included in the precache.
                prerender: { entries: ["/offline"] },
            },
            {
                // SvelteKit renders <head> itself and `app.html` links the manifest.
                injectRegister: false,
                registerType: "prompt",
                kit: { includeVersionFile: true },
                manifest: {
                    name: "GymLab Trainee",
                    short_name: "GymLab Trainee",
                    description: "برنامه تمرینی و غذایی، تمرین امروز و روند پیشرفت",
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
                    cacheId: `gymlab-trainee-${VERSION}`,
                    globPatterns: ["client/**/*.{js,css,ico,woff,woff2,webmanifest}", "client/icons/**/*.png"],
                    // The plugin always appends a `prerendered/**` pattern, but these
                    // apps render every page on the server, so it never matches.
                    globStrict: false,
                    // Pages are rendered by adapter-node, so there is no app shell to fall back to.
                    navigateFallback: undefined,
                    runtimeCaching: [
                        {
                            urlPattern: ({ request }) => request.mode === "navigate",
                            handler: "NetworkFirst",
                            options: {
                                cacheName: `pages-${VERSION}`,
                                networkTimeoutSeconds: 3,
                                expiration: { maxEntries: 30, maxAgeSeconds: 604800 },
                                precacheFallback: { fallbackURL: "/offline" },
                            },
                        },
                        {
                            urlPattern: ({ request }) => request.destination === "image",
                            handler: "CacheFirst",
                            options: {
                                cacheName: `images-${VERSION}`,
                                expiration: { maxEntries: 60, maxAgeSeconds: 2592000 },
                                cacheableResponse: { statuses: [0, 200] },
                            },
                        },
                    ],
                },
                devOptions: { enabled: false },
            },
        ),
    ]),
    test: {
        projects: [
            {
                extends: "./vite.config.ts",
                test: {
                    name: "integration",
                    environment: "node",
                    include: ["src/**/*.spec.ts"],
                    setupFiles: ["./src/testing/setup.ts"],
                    // Integration tests share one database.
                    fileParallelism: false,
                },
            },
        ],
    },
});
