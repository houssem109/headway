import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesSearch, normalizeSearch, searchTokens } from "./search.js";

describe("Anabin Tunisia search", () => {
  it("strips French accents and Arabic diacritics", () => {
    assert.equal(normalizeSearch("Mathématiques"), "mathematiques");
    assert.equal(normalizeSearch("صفاقس"), "صفاقس");
    assert.equal(normalizeSearch("الإعلامية"), "الاعلامية");
  });

  it("maps Arabic and French shorthand", () => {
    assert.deepEqual(searchTokens("انفو"), ["info"]);
    assert.deepEqual(searchTokens("اعلامية"), ["info"]);
    assert.deepEqual(searchTokens("اسبيريت"), ["esprit"]);
    assert.deepEqual(searchTokens("إسبريت"), ["esprit"]);
    assert.deepEqual(searchTokens("صفاقس"), ["sfax"]);
    assert.deepEqual(searchTokens("المنستير"), ["monastir"]);
    assert.deepEqual(searchTokens("تونس"), ["tunis"]);
    assert.deepEqual(searchTokens("maths"), ["math"]);
  });

  it("matches normalized catalog text", () => {
    assert.equal(matchesSearch("diplome national de licence en informatique universite de sfax", "انفو صفاقس"), true);
    assert.equal(matchesSearch("esprit tunis", "إسبريت"), true);
    assert.equal(matchesSearch("esprit tunis", "اسبيريت"), true);
    assert.equal(matchesSearch("universite de sfax", "monastir"), false);
  });
});
