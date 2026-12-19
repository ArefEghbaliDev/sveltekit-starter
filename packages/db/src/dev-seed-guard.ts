const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "postgres"]);

/**
 * The dev seed creates fake accounts and wipes their plans, so it must never
 * touch a real deployment. Only local/compose databases are accepted.
 */
export function assertDevDatabaseUrl(connectionString: string): void {
    if (process.env.NODE_ENV === "production") {
        throw new Error("Refusing to seed dev data with NODE_ENV=production.");
    }

    const { hostname } = new URL(connectionString);

    if (!LOCAL_HOSTS.has(hostname)) {
        throw new Error(`Refusing to seed dev data into "${hostname}": only local databases are allowed.`);
    }
}
