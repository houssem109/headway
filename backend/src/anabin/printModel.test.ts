import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { officialPrintDocumentFromDetail } from "./printModel.js";
import { renderOfficialPrintPdf } from "./printPdf.js";

const degreeDetail = {
  nameShort: "Ash-shahada al-wataniyya li-l-bakaluriyus fi idarat al-a'mal / Bachelor of Science in Business Administration",
  country: { nameShort: "Tunesien" },
  degreeType: {
    nameShort: "Ash-shahada al-wataniyya li-l-bakaluriyus / Bachelor of Science",
    degreeclass: { nameShort: "A4" },
  },
  fieldOfStudy: { nameShort: "Business Administration" },
  equivalences: [{ equivalenceClass: "Entspricht", degreeType: { nameShort: "Bachelor 3j" }, comment: null }],
  institutions: [
    {
      nameShort: "Tunis Business School / Institut Supérieur des Affaires de Tunis",
      location: { originName: "Tunis" },
      institutionType: { nameShort: "Staatliche Hochschulen", status: { nameShort: "H+" } },
      country: { nameShort: "Tunesien" },
    },
  ],
};

describe("Anabin Chromium-free print fallback", () => {
  it("maps live degree JSON onto the German Anabin print sections", () => {
    const doc = officialPrintDocumentFromDetail("degree", degreeDetail);
    assert.equal(doc.summary[0]?.label, "Land");
    assert.equal(doc.summary[1]?.label, "Abschluss");
    assert.deepEqual(
      doc.sections.map((section) => section.title),
      ["Beschreibung", "Bewertung", "Verleihende Institutionen"],
    );
    const description = doc.sections[0]?.blocks[0];
    assert.equal(description?.type, "table");
    if (description?.type === "table") {
      assert.equal(description.table.rows.some((row) => row[0] === "Abschlussklasse" && row[1] === "A4"), true);
    }
  });

  it("writes the specified A4 print layout without Chromium", async () => {
    const bytes = await renderOfficialPrintPdf(officialPrintDocumentFromDetail("degree", degreeDetail), "27/12/2026 00:16");
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    assert.equal(bytes.length > 1500, true);
  });
});
