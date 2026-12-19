import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";
import { resolveTestDatabaseUrl } from "@fitness/db/testing";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");

// Vite's env layering: .env -> .env.local -> .env.test -> .env.test.local.
// Shell values always win, matching the loadRootEnv plugin used by the apps.
const fileEnv = loadEnv("test", root, "");
for (const [key, value] of Object.entries(fileEnv)) {
    if (!(key in process.env)) process.env[key] = value;
}

// The suite gets its own database so a parallel `vp test` run cannot interfere.
const databaseUrl = resolveTestDatabaseUrl("e2e");
const otpApiUrl = process.env.OTP_API_URL ?? "http://127.0.0.1:4010/api/OTP/v1/setOTP";
process.env.DATABASE_URL = databaseUrl;
process.env.OTP_API_URL = otpApiUrl;

const serverEnv = Object.fromEntries(
    Object.entries({ ...process.env, DATABASE_URL: databaseUrl, OTP_API_URL: otpApiUrl }).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
    ),
);

function app(name: string, port: number) {
    return {
        command: "vp dev",
        cwd: path.join(root, "apps", name),
        url: `http://localhost:${port}/api/health`,
        reuseExistingServer: false,
        timeout: 120_000,
        env: serverEnv,
    };
}

export default defineConfig({
    testDir: "./tests",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: 0,
    reporter: [["list"]],
    globalSetup: "./global-setup.ts",
    timeout: 60_000,
    expect: { timeout: 15_000 },
    use: {
        baseURL: "http://localhost:5173",
        ...devices["Pixel 7"],
        trace: "retain-on-failure",
        video: "retain-on-failure",
        screenshot: "only-on-failure",
    },
    webServer: [
        {
            command: "node otp-stub.mjs",
            cwd: here,
            url: "http://127.0.0.1:4010/__test/otp",
            reuseExistingServer: false,
            timeout: 30_000,
        },
        app("landing-page", 5173),
        app("coach", 5174),
        app("trainee", 5175),
    ],
});
