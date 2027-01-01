import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeInstitution, normalizeStatus, reuseUnchanged } from "./normalize.js";

describe("Anabin normalization", () => {
  it("normalizes real Anabin status labels", () => {
    assert.equal(normalizeStatus("H+"), "H+");
    assert.equal(normalizeStatus("H +/-"), "H+/-");
    assert.equal(normalizeStatus("H+/-"), "H+/-");
    assert.equal(normalizeStatus("H-"), "H-");
  });

  it("keeps parent university links for faculties", () => {
    const institution = normalizeInstitution({
      _id: "6729e7d34a3c434b0b3cd60a",
      nameShort: "Ecole Centrale Superieure Privee",
      abbreviation: "",
      homepage: "",
      institutionType: {
        nameShort: "Private Hochschulen mit staatlicher Anerkennung",
        status: { nameShort: "H +/-" },
      },
      location: { originName: "Tunis" },
      parent: {
        _id: "6729e7d34a3c434b0b3cac60",
        nameShort: "Université Centrale Privée de Tunis",
      },
      degrees: [],
    });

    assert.equal(institution?.status, "H+/-");
    assert.equal(institution?.officialUrl, "https://anabin.kmk.org/db/institutionen/6729e7d34a3c434b0b3cd60a");
    assert.equal(institution?.sector, "Privé");
    assert.equal(institution?.parentId, "6729e7d34a3c434b0b3cac60");
    assert.equal(institution?.parentName, "Université Centrale Privée de Tunis");
  });

  it("skips rewriting unchanged hashes", () => {
    const previous = [{ id: "a", hash: "same", title: "old" }];
    const next = [{ id: "a", hash: "same", title: "new" }];
    const result = reuseUnchanged(previous, next);
    assert.equal(result.unchanged, 1);
    assert.equal(result.written, 0);
    assert.equal(result.records[0]?.title, "old");
  });
});
