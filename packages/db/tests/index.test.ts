import { expect, test } from "vite-plus/test";
import { createDb, schema, user } from "../src/index.ts";

test("exports the database schema and factory", () => {
    expect(schema.user).toBe(user);
    expect(typeof createDb).toBe("function");
});
