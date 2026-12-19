import { drizzle } from "drizzle-orm/node-postgres";
import * as appSchema from "./schema.ts";
import * as authSchema from "./auth-schema.ts";
import { relations } from "./relations.ts";

export const schema = { ...appSchema, ...authSchema };

export interface CreateDbOptions {
    connectionString: string;
}

export function createDb({ connectionString }: CreateDbOptions) {
    return drizzle(connectionString, { relations });
}

export type Database = ReturnType<typeof createDb>;

export function requireEnv(name: string): string {
    const value = process.env[name];
    if (value === undefined || value === "") {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

let dbInstance: Database | undefined;

export function getDb(): Database {
    dbInstance ??= createDb({ connectionString: requireEnv("DATABASE_URL") });
    return dbInstance;
}
