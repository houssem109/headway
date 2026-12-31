import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CatalogError, type FieldDefinition } from "./types.js";
import { activeFields, checkValue, keyFromLabel, mergeExtra, readFieldInput, readLogo } from "./validation.js";

function field(patch: Partial<FieldDefinition>): FieldDefinition {
  return {
    id: "1", entity: "program", key: "f", label: "F", type: "text", options: [], optionsSource: "",
    appliesToLevel: "both", required: false, showInStudentDetails: true, section: "", translations: {},
    sortOrder: 0, isArchived: false, ...patch,
  };
}

describe("custom field validation", () => {
  it("checks each type", () => {
    const cases: [Partial<FieldDefinition>, unknown, string][] = [
      [{ type: "text" }, "ok", ""],
      [{ type: "text" }, 4, "invalid"],
      [{ type: "text" }, "x".repeat(1001), "too_long"],
      [{ type: "number" }, 12.5, ""],
      [{ type: "number" }, "12", "number"],
      [{ type: "url" }, "https://example.org/a", ""],
      [{ type: "url" }, "javascript:alert(1)", "url"],
      [{ type: "url" }, "example.org", "url"],
      [{ type: "date" }, "2027-07-15", ""],
      [{ type: "date" }, "2027-02-30", "date"],
      [{ type: "boolean" }, "yes", "invalid"],
      [{ type: "select", options: ["a"] }, "b", "option"],
      [{ type: "multi_select", options: ["a", "b"] }, ["a", "b"], ""],
      [{ type: "multi_select", options: ["a"] }, ["a", "c"], "option"],
      [{ type: "multi_select", optionsSource: "tests" }, ["GRE"], ""],
    ];
    for (const [patch, value, expected] of cases) {
      assert.equal(checkValue(field(patch), value, ["GRE"]), expected, `${patch.type} ${String(value)}`);
    }
  });

  it("enforces required fields and rejects unknown keys", () => {
    const errors: Record<string, string> = {};
    mergeExtra({ other: "x" }, {}, [field({ required: true })], [], errors);
    assert.deepEqual(errors, { "extra.other": "unknown", "extra.f": "required" });
  });

  it("keeps values of archived fields", () => {
    const fields = [field({ key: "old", isArchived: true }), field({ key: "now" })];
    const errors: Record<string, string> = {};
    const next = mergeExtra({ now: "b" }, { old: "kept", now: "a" }, activeFields(fields, "program"), [], errors);
    assert.deepEqual(next, { old: "kept", now: "b" });
    assert.deepEqual(errors, {});
  });

  it("only applies fields for the chosen level", () => {
    const fields = [field({ key: "m", appliesToLevel: "Master" }), field({ key: "all" })];
    assert.deepEqual(activeFields(fields, "program", "Bachelor").map((f) => f.key), ["all"]);
  });

  it("generates a unique key and locks it", () => {
    assert.equal(keyFromLabel("Durée (semestres)", new Set()), "duree_semestres");
    assert.equal(keyFromLabel("Durée", new Set(["duree"])), "duree_2");
    const created = { ...readFieldInput({ entity: "program", type: "text", label: "Campus" }, []), id: "1" };
    assert.equal(created.key, "campus");
    assert.equal(readFieldInput({ label: "Site" }, [created], created).key, "campus");
    assert.throws(() => readFieldInput({ key: "other" }, [created], created), CatalogError);
    assert.throws(() => readFieldInput({ entity: "program", type: "select", label: "X" }, []), CatalogError);
  });

  it("accepts only real images as logos", () => {
    assert.throws(() => readLogo(Buffer.from("<svg onload=alert(1)></svg>")), CatalogError);
    assert.throws(() => readLogo(Buffer.alloc(3 * 1024 * 1024)), CatalogError);
    assert.equal(readLogo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])).mimeType, "image/png");
  });
});
