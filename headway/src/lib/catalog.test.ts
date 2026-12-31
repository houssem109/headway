import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildEntries, emptyCatalogFilters, fieldLabel, fieldsFor, filterEntries, groupBySection,
  groupByUniversity, paginate, safeUrl, type CatalogField, type PublicCatalog,
} from "./catalog";

const field = (patch: Partial<CatalogField>): CatalogField => ({
  entity: "program", key: "k", label: "Label", type: "text", options: [], optionsSource: "",
  appliesToLevel: "both", section: "", translations: {}, sortOrder: 0, ...patch,
});
const uni = { id: "u", name: "Uni München", state: "Bayern", city: "München", logo: null, logoIsOfficial: false, website: null, extra: {} };
const catalog: PublicCatalog = {
  universities: [uni],
  fields: [],
  programs: [
    { id: "1", universityId: "u", name: "Informatik", level: "Bachelor", category: "S01", extra: { required_language_level: "C1 (DSH-2)" } },
    { id: "2", universityId: "u", name: "Data", level: "Master", category: "S02", extra: { city: "Garching" } },
  ],
};

describe("catalogue helpers", () => {
  it("filters and groups programmes", () => {
    const entries = buildEntries(catalog);
    assert.equal(filterEntries(entries, { ...emptyCatalogFilters, query: "munchen" }).length, 2);
    assert.equal(filterEntries(entries, { ...emptyCatalogFilters, level: "C1" })[0]?.program.id, "1");
    assert.equal(filterEntries(entries, { ...emptyCatalogFilters, cycle: "Master" })[0]?.city, "Garching");
    assert.equal(groupByUniversity(entries).size, 1);
  });

  it("orders fields by section and level", () => {
    const fields = [
      field({ key: "b", section: "B", sortOrder: 2 }),
      field({ key: "a", section: "A", sortOrder: 1 }),
      field({ key: "m", section: "A", sortOrder: 3, appliesToLevel: "Master" }),
    ];
    assert.deepEqual(fieldsFor(fields, "program", "Bachelor").map((f) => f.key), ["a", "b"]);
    assert.deepEqual(groupBySection(fieldsFor(fields, "program", "Master")).map((g) => g.fields.length), [2, 1]);
    assert.equal(fieldLabel(field({ translations: { label: { ar: "س" } } }), "ar"), "س");
    assert.equal(fieldLabel(field({}), "en"), "Label");
  });

  it("clamps pages and blocks unsafe links", () => {
    assert.equal(paginate([1, 2, 3], 9, 2).page, 1);
    assert.equal(safeUrl("javascript:alert(1)"), "");
  });
});
