import { defineConfig } from "vite-plus";

export default defineConfig({
    staged: {
        "*": "vp check --fix",
    },
    fmt: {
        svelte: true,
        tabWidth: 4,
        printWidth: 130,
    },
    lint: {
        jsPlugins: ["@rsvelte/oxlint-plugin", { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
        rules: {
            "vite-plus/prefer-vite-plus-imports": "error",
            "no-unused-expressions": "error",
            "no-unused-vars": "error",
        },
        options: { typeAware: true, typeCheck: true },
        ignorePatterns: [".opencode/**"],
    },
    run: {
        // Cache `vite.config.ts` tasks only. Package scripts often mutate
        // external state (database, storage) that Vite Task cannot fingerprint.
        cache: {
            scripts: false,
        },
    },
});
