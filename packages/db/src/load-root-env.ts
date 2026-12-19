import { loadEnv, type Plugin } from "vite-plus";

/**
 * Loads the monorepo-root .env into `process.env` during dev.
 *
 * SvelteKit reads its own env dir for `$app/env/*` variables, but anything
 * that reads `process.env` directly (e.g. `getDb()`) needs the values on the
 * real environment object. Shell values always win over the file.
 */
export function loadRootEnv(envDir: string): Plugin {
    return {
        name: "load-root-env",
        enforce: "pre",
        config(config) {
            const env = loadEnv(config.mode ?? "development", envDir, "");
            for (const [key, value] of Object.entries(env)) {
                if (!(key in process.env)) process.env[key] = value;
            }
        },
    };
}
