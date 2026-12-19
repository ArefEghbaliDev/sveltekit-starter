import { expect, test } from "vite-plus/test";
import { movementBaseSchema, planTypeSchema, traineeSchema } from "../src/index.ts";

test("exports shared schemas", () => {
    expect(planTypeSchema.parse("workout")).toBe("workout");
    expect(movementBaseSchema.shape.name).toBeDefined();
    expect(traineeSchema.shape.name).toBeDefined();
});
