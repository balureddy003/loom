import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { default as addFormats } from "ajv-formats";
import type { ErrorObject } from "ajv";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(here, "../../spec/schemas/cost-event.schema.json");
const validDir = join(here, "../../spec/examples/cost-event/valid");
const ajv = new Ajv2020({ strict: false, allErrors: true });
(addFormats as unknown as (a: Ajv2020) => void)(ajv);
const some = (fn: (e: ErrorObject) => boolean) => validate.errors?.some(fn) ?? false;
const validate = ajv.compile(JSON.parse(readFileSync(schemaPath, "utf8")));
const read = (name: string) => JSON.parse(readFileSync(join(validDir, name), "utf8")) as Record<string, unknown>;
const base = () => read("reserved.json");

describe("CostEvent lifecycle schema", () => {
  it("accepts every valid lifecycle fixture", () => {
    for (const name of readdirSync(validDir).filter((f) => f.endsWith(".json"))) {
      expect(validate(read(name)), `${name}: ${JSON.stringify(validate.errors)}`).toBe(true);
    }
  });
  it("rejects a settled event without a reservationId", () => {
    expect(validate({ ...base(), status: "settled" })).toBe(false);
    expect(some((e) => e.keyword === "required" && e.params.missingProperty === "reservationId")).toBe(true);
  });
  it("rejects a released event with a non-zero amount", () => {
    expect(validate({ ...base(), status: "released", reservationId: "r1", amount: 1 })).toBe(false);
    expect(some((e) => e.keyword === "const" && e.instancePath === "/amount")).toBe(true);
  });
  it("rejects a reserved event with a reservationId or a zero amount", () => {
    expect(validate({ ...base(), status: "reserved", reservationId: "r1" })).toBe(false);
    expect(some((e) => e.keyword === "not" && e.schemaPath.endsWith("/not"))).toBe(true);
    expect(validate({ ...base(), status: "reserved", amount: 0 })).toBe(false);
    expect(some((e) => e.keyword === "exclusiveMinimum" && e.instancePath === "/amount")).toBe(true);
  });
});
