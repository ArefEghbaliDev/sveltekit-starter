import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { getDb } from "./client.ts";

// Applies the SQL migrations shipped inside this package (`../drizzle`). The
// landing container's entrypoint runs this before the server boots, so the
// running image always owns the migrations it applies.
const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

await migrate(getDb(), { migrationsFolder });

console.log(`Migrations applied from ${migrationsFolder}.`);
process.exit(0);
