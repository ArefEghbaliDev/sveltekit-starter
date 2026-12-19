import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

// drizzle-kit does not load .env files, so pull in the monorepo-root one.
// Variables already present in the environment always win.
const rootEnvFile = path.resolve(process.cwd(), "../../.env");
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

export default defineConfig({
    out: "./drizzle",
    // Auth tables live in a separate file, but `schema.ts` references them via
    // foreign keys. Both must be listed or the generated SQL creates FKs to
    // `"user"` without ever creating the table.
    schema: ["./src/schema.ts", "./src/auth-schema.ts"],
    dialect: "postgresql",
    dbCredentials: {
        url: process.env.DATABASE_URL!,
    },
});
