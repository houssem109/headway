import type { AnabinRecordType } from "./types.js";
import {
  OFFICIAL_PRINT_URLS,
  type OfficialPrintDocument,
  type PrintBlock,
  type PrintSection,
  type PrintSummaryLine,
  type PrintTable,
} from "./printLayout.js";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function named(value: unknown) {
  if (!value || typeof value !== "object") {
    return "";
  }
  return text((value as { nameShort?: unknown }).nameShort);
}

function htmlText(value: unknown) {
  return text(value)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function officialEmail(value: string) {
  const [local, domain] = value.split("@");
  if (!local || !domain) {
    return value;
  }
  return `${local}(AT)${domain.replaceAll(".", "(DOT)")}`;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asList(value: unknown) {
  return Array.isArray(value) ? value : [];
}

function kvTable(rows: Array<[string, string]>): PrintTable {
  return {
    kind: "kv",
    headers: [],
    rows: rows.filter((row) => row[1]),
  };
}

function gridTable(headers: string[], rows: string[][]): PrintTable {
  return { kind: "grid", headers, rows };
}

function languageName(value: unknown) {
  const record = asRecord(value);
  return named(record?.language) || named(value);
}

function degreeDocument(detail: Record<string, unknown>): OfficialPrintDocument {
  const country = named(detail.country) || "Tunesien";
  const title = text(detail.nameShort);
  const degreeType = asRecord(detail.degreeType);
  const field = asRecord(detail.fieldOfStudy);
  const descriptionRows: Array<[string, string]> = [
    ["Abschluss", title],
    ["Abschluss (deutsche Übersetzung)", text(detail.nameGerman)],
    ["Abschlusstyp", named(degreeType)],
    ["Abschlusstyp (deutsche Übersetzung)", text(degreeType?.nameGerman)],
    ["Studienrichtung", named(field)],
    ["Studienrichtung (deutsche Übersetzung)", text(field?.nameGerman)],
    ["Abschlussklasse", named(degreeType?.degreeclass) || named(detail.degreeclass)],
  ];

  const blocks: PrintBlock[] = [{ type: "table", table: kvTable(descriptionRows) }];
  const alternatives = asList(detail.alternativeNames)
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item && text(item.nameShort)));
  if (alternatives.length) {
    blocks.push({
      type: "table",
      table: gridTable(
        ["Andere Bezeichnung für diesen Abschluss", "Sprache", "Deutsche Übersetzung", "Kommentar"],
        alternatives.map((item) => [
          text(item.nameShort),
          languageName(item),
          text(item.nameGerman),
          text(item.comment),
        ]),
      ),
    });
  }

  const sections: PrintSection[] = [{ title: "Beschreibung", blocks }];
  const equivalences = asList(detail.equivalences)
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item));
  if (equivalences.length) {
    sections.push({
      title: "Bewertung",
      blocks: [
        {
          type: "table",
          table: gridTable(
            ["Äquivalenzklasse", "Entsprechender dt. Abschlusstyp", "Kommentar"],
            equivalences.map((item) => [
              text(item.equivalenceClass),
              named(item.degreeType),
              htmlText(item.comment),
            ]),
          ),
        },
      ],
    });
  }

  const institutions = asList(detail.institutions)
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item && named(item)));
  if (institutions.length) {
    sections.push({
      title: "Verleihende Institutionen",
      blocks: [
        {
          type: "table",
          table: gridTable(
            ["Name der Institution", "Ort", "Institutionstyp", "Status", "Land"],
            institutions.map((item) => {
              const type = asRecord(item.institutionType);
              return [
                named(item),
                text(asRecord(item.location)?.originName),
                named(type),
                named(type?.status),
                named(item.country),
              ];
            }),
          ),
        },
      ],
    });
  }

  return {
    officialUrl: OFFICIAL_PRINT_URLS.degree,
    summary: [
      { label: "Land", value: country },
      { label: "Abschluss", value: title },
    ],
    sections,
  };
}

function nameRows(items: unknown[], withLanguage: boolean) {
  return items
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item && text(item.nameShort)))
    .map((item) =>
      withLanguage
        ? [text(item.nameShort), text(item.nameGerman) || text(item.nameTranslated), text(item.comment), languageName(item)]
        : [text(item.nameShort), text(item.nameGerman), text(item.comment)],
    );
}

function institutionDocument(detail: Record<string, unknown>): OfficialPrintDocument {
  const country = named(detail.country) || "Tunesien";
  const title = text(detail.nameShort);
  const type = asRecord(detail.institutionType);
  const contactRows: Array<[string, string]> = [
    ["Abkürzung", text(detail.abbreviation)],
    ["Anschrift", htmlText(detail.address)],
    ["Telefon", text(detail.phone)],
    ["Fax", text(detail.fax)],
    ["E-Mail", officialEmail(text(detail.email))],
    ["Homepage", text(detail.homepage)],
    ["Kommentar", htmlText(detail.description)],
  ];

  const sections: PrintSection[] = [
    { title: "Kontakt", blocks: [{ type: "table", table: kvTable(contactRows) }] },
  ];

  const nameBlocks: PrintBlock[] = [];
  const alternatives = nameRows(asList(detail.alternativeNames), true);
  if (alternatives.length) {
    nameBlocks.push({ type: "heading", text: "Name der Institution in einer anderen Sprache" });
    nameBlocks.push({
      type: "table",
      table: gridTable(["Name in anderer Sprache", "Deutsche Übersetzung", "Kommentar", "Sprache"], alternatives),
    });
  }
  if (asList(detail.outdatedNames).length) {
    nameBlocks.push({ type: "heading", text: "Veralteter Name der Institution" });
    nameBlocks.push({
      type: "table",
      table: gridTable(
        ["Veralteter Name", "Veralteter Name in einer anderen Sprache", "Deutsche Übersetzung", "Kommentar", "Sprache"],
        asList(detail.outdatedNames)
          .map((item) => asRecord(item))
          .filter((item): item is Record<string, unknown> => Boolean(item && text(item.nameShort)))
          .map((item) => [
            text(item.nameShort),
            text(item.nameTranslated),
            text(item.nameGerman),
            text(item.comment),
            languageName(item),
          ]),
      ),
    });
  }
  const aliases = nameRows(asList(detail.aliasNames), false);
  if (aliases.length) {
    nameBlocks.push({ type: "heading", text: "Aliasname der Institution" });
    nameBlocks.push({
      type: "table",
      table: gridTable(["Aliasname", "Deutsche Übersetzung", "Kommentar"], aliases),
    });
  }
  if (nameBlocks.length) {
    sections.push({ title: "Andere Namen für diese Institution", blocks: nameBlocks });
  }

  sections.push({
    title: "Status",
    blocks: [
      {
        type: "table",
        table: kvTable([
          ["Institutionstyp", named(type)],
          ["Status", named(type?.status)],
        ]),
      },
    ],
  });

  const degrees = asList(detail.degrees)
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item && text(item.nameShort)));
  if (degrees.length) {
    sections.push({
      title: "Abschlüsse",
      blocks: [
        {
          type: "table",
          table: gridTable(
            ["Abschlussbezeichnung", "Abschlusstyp", "Abschlussklasse", "Land"],
            degrees.map((item) => {
              const degreeType = asRecord(item.degreeType);
              return [
                text(item.nameShort),
                named(degreeType),
                named(degreeType?.degreeclass),
                named(item.country),
              ];
            }),
          ),
        },
      ],
    });
  }

  const children = asList(detail.children)
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item && text(item.nameShort)));
  if (children.length) {
    sections.push({
      title: "Untergeordnete Institutionen",
      blocks: [
        {
          type: "table",
          table: gridTable(
            ["Name der Institution"],
            children.map((item) => [text(item.nameShort)]),
          ),
        },
      ],
    });
  }

  return {
    officialUrl: OFFICIAL_PRINT_URLS.institution,
    summary: [
      { label: "Land", value: country },
      { label: "Bildungsinstitution", value: title },
    ],
    sections,
  };
}

function bacDocument(detail: Record<string, unknown>): OfficialPrintDocument {
  const country = named(detail.country) || "Tunesien";
  const parent = asRecord(detail.parent);
  const section = text(detail.nameShort);
  const summary: PrintSummaryLine[] = [
    { label: "Land", value: country },
    { label: "Schulabschluss", value: named(parent) || section },
  ];
  if (parent && section) {
    summary.push({ label: "Spezifizierung", value: section });
  }

  const blocks: PrintBlock[] = [];
  for (const group of asList(detail.casegroups)) {
    const item = asRecord(group);
    if (!item) {
      continue;
    }
    const certificates = asList(item.involvedCertificates)
      .map((entry) => named(asRecord(entry)?.certificate) || named(entry))
      .filter(Boolean)
      .join("\n");
    const rules = asList(item.rules)
      .map((rule) => {
        const entry = asRecord(rule);
        return [named(entry?.ruletype), text(entry?.institutiontype), htmlText(entry?.bindingComment)]
          .filter(Boolean)
          .join("\n");
      })
      .filter(Boolean)
      .join("\n");
    blocks.push({
      type: "table",
      table: gridTable(
        [text(item.nameShort) || "Bewertung", "Weitere Bedingungen"],
        [
          [certificates, ""],
          [rules, htmlText(item.comment)],
        ],
      ),
    });
  }

  return {
    officialUrl: OFFICIAL_PRINT_URLS.bac,
    summary,
    sections: [
      {
        title: "Bewertung Schulabschluss",
        blocks: blocks.length ? blocks : [{ type: "text", text: htmlText(detail.comment) }],
      },
    ],
  };
}

export function officialPrintDocumentFromDetail(
  type: AnabinRecordType,
  detail: Record<string, unknown>,
): OfficialPrintDocument {
  if (type === "degree") {
    return degreeDocument(detail);
  }
  if (type === "institution") {
    return institutionDocument(detail);
  }
  return bacDocument(detail);
}
