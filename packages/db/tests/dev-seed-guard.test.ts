import { expect, test } from "vite-plus/test";
import { assertDevDatabaseUrl } from "../src/dev-seed-guard.ts";

test("accepts local database hosts", () => {
    expect(() => assertDevDatabaseUrl("postgres://user:pass@localhost:5432/gymlab")).not.toThrow();
    expect(() => assertDevDatabaseUrl("postgres://user:pass@127.0.0.1:5432/gymlab")).not.toThrow();
    expect(() => assertDevDatabaseUrl("postgres://user:pass@postgres:5432/gymlab")).not.toThrow();
});

test("rejects remote database hosts", () => {
    expect(() => assertDevDatabaseUrl("postgres://user:pass@db.gymlab.ir:5432/gymlab")).toThrow(/only local databases/);
});
