import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { reshapeArabic, visualPdfText } from "./arabicPdf.js";
import { officialFicheModel } from "./ficheModel.js";
import { renderFichePdf } from "./fichePdf.js";

const degreeDetail = {
  _id: "6729e73f4a3c434b0b3ba25e",
  nameShort: "Al-ustadhiyya fi-t-tarbiya al-badaniyya / Maîtrise en Education Physique",
  nameGerman: "Zeugnis der Maîtrise in der Sportpädagogik",
  country: { nameShort: "Tunesien" },
  degreeType: { nameShort: "Al-ustadhiyya / الأستاذية / Maîtrise" },
  fieldOfStudy: { nameShort: "Sport" },
  equivalences: [{ equivalenceClass: "Entspricht", degreeType: { nameShort: "Maîtrise" } }],
  institutions: [{ nameShort: "Institut supérieur du sport et de l'éducation physique" }],
};

describe("Anabin built-in fiche PDF", () => {
  it("keeps the official German fiche fields", () => {
    const fiche = officialFicheModel("degree", degreeDetail);
    assert.equal(fiche.title.includes("Maîtrise en Education Physique"), true);
    assert.equal(
      fiche.rows.some((row) => row.label === "Deutsche Übersetzung" && row.value.includes("Sportpädagogik")),
      true,
    );
    assert.equal(
      fiche.rows.some((row) => row.label === "Abschlusstyp" && row.value.includes("الأستاذية")),
      true,
    );
  });

  it("shapes Arabic letters into connected presentation forms", () => {
    const shaped = reshapeArabic("الأستاذية");
    assert.equal(shaped.includes("أ"), false);
    assert.equal(visualPdfText("الأستاذية").length > 0, true);
  });

  it("keeps Arabic phrase word order readable in a left-to-right PDF", () => {
    const visual = visualPdfText("جامعة تونس المنار");
    const words = visual.split(" ");
    assert.equal(words.length, 3);
    assert.equal(words[0], [...reshapeArabic("المنار")].reverse().join(""));
    assert.equal(words[2], [...reshapeArabic("جامعة")].reverse().join(""));
  });

  it("writes a PDF without Chromium", async () => {
    const bytes = await renderFichePdf("degree", degreeDetail);
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    assert.equal(bytes.length > 1500, true);
  });
});
