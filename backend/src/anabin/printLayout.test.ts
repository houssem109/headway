import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatPrintStamp,
  germanCaps,
  officialPrintFooterTemplate,
  officialPrintHeaderTemplate,
  renderOfficialPrintHtml,
  type OfficialPrintDocument,
} from "./printLayout.js";

const degreePrint: OfficialPrintDocument = {
  officialUrl: "https://anabin.kmk.org/db/hochschulabschluesse",
  summary: [
    { label: "Land", value: "Tunesien" },
    {
      label: "Abschluss",
      value: "Ash-shahada al-wataniyya li-l-bakaluriyus fi idarat al-a'mal / Bachelor of Science in Business Administration",
    },
  ],
  sections: [
    {
      title: "Beschreibung",
      blocks: [
        {
          type: "table",
          table: {
            kind: "kv",
            headers: [],
            rows: [
              ["Abschluss", "Bachelor of Science in Business Administration"],
              ["Abschlusstyp", "Bachelor of Science"],
              ["Studienrichtung", "Business Administration"],
              ["Abschlussklasse", "A4"],
            ],
          },
        },
      ],
    },
    {
      title: "Bewertung",
      blocks: [
        {
          type: "table",
          table: {
            kind: "grid",
            headers: ["Äquivalenzklasse", "Entsprechender dt. Abschlusstyp", "Kommentar"],
            rows: [["Entspricht", "Bachelor 3j", ""]],
          },
        },
      ],
    },
    {
      title: "Verleihende Institutionen",
      blocks: [
        {
          type: "table",
          table: {
            kind: "grid",
            headers: ["Name der Institution", "Ort", "Institutionstyp", "Status", "Land"],
            rows: [["Tunis Business School", "Tunis", "Staatliche Hochschulen", "H+", "Tunesien"]],
          },
        },
      ],
    },
  ],
};

describe("Official Anabin print layout", () => {
  it("keeps German labels and the specified A4 print chrome", () => {
    const html = renderOfficialPrintHtml(degreePrint);
    assert.equal(html.includes("<title>https://anabin.kmk.org/db/hochschulabschluesse</title>"), true);
    assert.equal(html.includes("<b>Land:</b> Tunesien"), true);
    assert.equal(html.includes("•"), true);
    assert.equal(html.includes("Beschreibung"), true);
    assert.equal(html.includes("ABSCHLUSS"), true);
    assert.equal(html.includes("ÄQUIVALENZKLASSE"), true);
    assert.equal(html.includes("NAME DER INSTITUTION"), true);
    assert.equal(html.includes("width:39%"), true);
    assert.equal(html.includes("width:49%"), true);
    assert.equal(html.includes("width:43%"), true);
    assert.equal(html.includes("#c8c8c8"), true);
    assert.equal(html.includes("background: #eef6f1"), false);
    assert.equal(html.includes("Headaway"), false);
    assert.equal(germanCaps("Äquivalenzklasse"), "ÄQUIVALENZKLASSE");
    assert.match(formatPrintStamp(new Date("2026-12-27T00:16:00")), /^\d{2}\/\d{2}\/2026 \d{2}:\d{2}$/);
  });

  it("places the date, official URL, about:blank and page counter in the running header and footer", () => {
    const header = officialPrintHeaderTemplate("27/12/2026 00:16", degreePrint.officialUrl);
    const footer = officialPrintFooterTemplate();
    assert.equal(header.includes("27/12/2026 00:16"), true);
    assert.equal(header.includes(degreePrint.officialUrl), true);
    assert.equal(header.includes("text-align:center"), true);
    assert.equal(footer.includes("about:blank"), true);
    assert.equal(footer.includes("pageNumber"), true);
    assert.equal(footer.includes("totalPages"), true);
  });
});
