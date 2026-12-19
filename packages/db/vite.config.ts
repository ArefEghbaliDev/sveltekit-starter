import path from "node:path";
import { defineConfig } from "vite-plus";
import { loadRootEnv } from "./src/load-root-env.ts";

const rootDir = path.resolve(import.meta.dirname, "../..");

export default defineConfig({
    envDir: rootDir,
    plugins: [loadRootEnv(rootDir)],
    pack: {
        dts: true,
    },
});
