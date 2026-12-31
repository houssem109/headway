import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CatalogStore, NewRow } from "./store.js";
import type { Entity, Extra, FieldDefinition, FieldLevel, FieldType, FieldValue, Level, Logo } from "./types.js";
import { checkValue, readLogo } from "./validation.js";
import { readWorkbook, readZip, type Sheet } from "./xlsx.js";

const seedDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../seed");
export const DEFAULT_WORKBOOK = path.join(seedDir, "headaway-universities.xlsx");
export const DEFAULT_LOGOS = path.join(seedDir, "university-logos.zip");

type Text3 = [fr: string, en: string, ar: string];
type FieldSpec = { key: string; label: Text3; type?: FieldType; hidden?: boolean };
type SectionSpec = { name: Text3; fields: FieldSpec[] };

const PROGRAM_CORE = new Set(["source_index", "degree_level", "university", "state", "program_name", "category"]);
const TEST_CORE = new Set(["code", "name"]);

const PROGRAM_SECTIONS: SectionSpec[] = [
  { name: ["Lieu", "Location", "الموقع"], fields: [{ key: "city", label: ["Ville", "City", "المدينة"] }] },
  {
    name: ["Langue", "Language", "اللغة"],
    fields: [
      { key: "teaching_language", label: ["Langue", "Language", "اللغة"] },
      { key: "required_language_level", label: ["Niveau requis", "Required level", "المستوى المطلوب"] },
    ],
  },
  {
    name: ["Dates et candidature", "Dates & application", "المواعيد والتقديم"],
    fields: [
      { key: "intake", label: ["Rentrée", "Intake", "بداية الدراسة"] },
      { key: "application_mode", label: ["Candidature", "Application method", "طريقة التقديم"] },
      { key: "application_opening", label: ["Ouverture", "Applications open", "فتح باب التقديم"] },
      { key: "application_deadline", label: ["Deadline", "Deadline", "آخر أجل"] },
    ],
  },
  {
    name: ["Frais", "Fees", "الرسوم"],
    fields: [
      { key: "fees", label: ["Frais", "Fees", "الرسوم"] },
      { key: "fees_url", label: ["Tarifs", "Fee details", "تفاصيل الرسوم"], type: "url" },
    ],
  },
  {
    name: ["Conditions d'admission", "Admission requirements", "شروط القبول"],
    fields: [
      { key: "admission", label: ["Admission", "Admission", "القبول"] },
      { key: "required_degree", label: ["Diplôme", "Required degree", "الشهادة المطلوبة"], type: "long_text" },
      { key: "required_ects", label: ["ECTS", "ECTS", "نقاط ECTS"] },
      { key: "required_subjects", label: ["Modules", "Modules", "المواد المطلوبة"], type: "long_text" },
      { key: "minimum_grade", label: ["Note", "Minimum grade", "الحد الأدنى للمعدل"] },
      { key: "selection_procedure", label: ["Sélection", "Selection", "إجراءات الاختيار"], type: "long_text" },
      { key: "required_documents", label: ["Documents", "Documents", "الوثائق"], type: "long_text" },
    ],
  },
  {
    name: ["Tests", "Tests", "الاختبارات"],
    fields: [{ key: "tests", label: ["Tests", "Tests", "الاختبارات"], type: "multi_select" }],
  },
  {
    name: ["Liens et remarques", "Links & notes", "روابط وملاحظات"],
    fields: [
      { key: "official_url", label: ["Lien officiel", "Official link", "الرابط الرسمي"], type: "url" },
      { key: "notes", label: ["Notes", "Notes", "ملاحظات"], type: "long_text" },
    ],
  },
];

const TEST_SECTIONS: SectionSpec[] = [
  {
    name: ["", "", ""],
    fields: [
      { key: "description", label: ["Description", "Description", "الوصف"], type: "long_text" },
      { key: "price", label: ["Prix", "Price", "السعر"] },
      { key: "location_and_format", label: ["Lieu et format", "Location and format", "المكان والصيغة"] },
      { key: "official_url", label: ["Site officiel", "Official website", "الموقع الرسمي"], type: "url" },
      { key: "notes", label: ["Notes", "Notes", "ملاحظات"], type: "long_text" },
      { key: "is_selection_test", label: ["Test de sélection", "Selection test", "اختبار انتقاء"], hidden: true },
    ],
  },
];

const translations = ([fr, en, ar]: Text3) => (fr ? { fr, en, ar } : {});

function sheetOf(book: Map<string, Sheet>, name: string) {
  const sheet = book.get(name);
  if (!sheet) throw new Error(`The workbook has no "${name}" sheet.`);
  return sheet;
}

function cell(row: Record<string, string>, key: string) {
  return row[key] ?? "";
}

function buildFields(entity: Entity, sheetName: string, sheet: Sheet, docs: Sheet, core: Set<string>, sections: SectionSpec[]) {
  const listed = new Set(sections.flatMap((section) => section.fields.map((field) => field.key)));
  const unlisted = sheet.columns.filter((key) => !core.has(key) && !listed.has(key)).map((key) => ({ key, label: [key, key, key] as Text3 }));
  const all: SectionSpec[] = [...sections, { name: ["Autres", "Other", "أخرى"], fields: unlisted }];

  const fields: NewRow<"field">[] = [];
  for (const section of all) {
    for (const spec of section.fields) {
      if (!sheet.columns.includes(spec.key)) continue;
      const doc = docs.rows.find((row) => row.sheet === sheetName && row.column === spec.key) ?? {};
      const suggested = cell(doc, "suggested_db_type");
      const level = cell(doc, "degree_level");
      const type: FieldType = spec.type ?? (/^BOOLEAN/i.test(suggested) ? "boolean" : "text");
      fields.push({
        entity,
        key: spec.key,
        label: spec.label[0],
        type,
        options: [],
        optionsSource: entity === "program" && spec.key === "tests" ? "tests" : "",
        appliesToLevel: (entity === "program" && (level === "Bachelor" || level === "Master") ? level : "both") as FieldLevel,
        required: /NOT NULL/i.test(suggested),
        showInStudentDetails: !spec.hidden,
        section: section.name[0],
        translations: { label: translations(spec.label), section: translations(section.name) },
        sortOrder: fields.length,
        isArchived: false,
      });
    }
  }
  return fields;
}

function readValue(field: NewRow<"field">, raw: string): FieldValue {
  if (field.type === "boolean") {
    if (raw === "yes") return true;
    if (raw === "no") return false;
    throw new Error(`Unexpected value "${raw}" in ${field.key}.`);
  }
  if (field.type === "multi_select") return JSON.parse(raw) as string[];
  return raw;
}

function buildExtra(row: Record<string, string>, fields: NewRow<"field">[], testCodes: string[], level?: Level): Extra {
  const extra: Extra = {};
  for (const field of fields) {
    const raw = cell(row, field.key);
    const where = `${field.key} (row ${cell(row, "source_index") || cell(row, "code")})`;
    if (level && field.appliesToLevel !== "both" && field.appliesToLevel !== level) {
      if (raw) throw new Error(`Unexpected value for ${level} in ${where}.`);
      continue;
    }
    if (raw === "") {
      if (field.required) throw new Error(`Missing value in ${where}.`);
      continue;
    }
    const value = readValue(field, raw);
    const error = checkValue({ ...field, id: "" } as FieldDefinition, value, testCodes);
    if (error) throw new Error(`Invalid value (${error}) in ${where}.`);
    extra[field.key] = value;
  }
  return extra;
}

export type SeedData = {
  fields: NewRow<"field">[];
  tests: NewRow<"test">[];
  universities: { row: NewRow<"university">; logo: Logo | null; programs: Omit<NewRow<"program">, "universityId">[] }[];
};

export function parseSeed(workbook: Buffer, logosZip: Buffer): SeedData {
  const book = readWorkbook(workbook);
  const logos = readZip(logosZip);
  const programs = sheetOf(book, "programs");
  const docs = sheetOf(book, "columns");
  const universitySheet = sheetOf(book, "universities");
  const testSheet = sheetOf(book, "tests");

  const programFields = buildFields("program", "programs", programs, docs, PROGRAM_CORE, PROGRAM_SECTIONS);
  const testFields = buildFields("test", "tests", testSheet, docs, TEST_CORE, TEST_SECTIONS);
  const testCodes = testSheet.rows.map((row) => cell(row, "code"));
  const tests = testSheet.rows.map((row) => ({
    code: cell(row, "code"),
    name: cell(row, "name"),
    extra: buildExtra(row, testFields, testCodes),
  }));

  const universities = new Map<string, SeedData["universities"][number]>();
  const seen = new Set<string>();
  for (const row of programs.rows) {
    const name = cell(row, "university");
    const level = cell(row, "degree_level");
    const sourceIndex = Number(cell(row, "source_index"));
    if (!name || !cell(row, "program_name") || !Number.isInteger(sourceIndex) || (level !== "Bachelor" && level !== "Master")) {
      throw new Error(`Incomplete programme row ${cell(row, "source_index")}.`);
    }
    const identity = JSON.stringify([name, cell(row, "program_name"), level]);
    if (seen.has(identity)) throw new Error(`Duplicate programme ${identity}.`);
    seen.add(identity);

    let university = universities.get(name);
    if (!university) {
      const info = universitySheet.rows.find((item) => item.university === name) ?? {};
      const file = cell(info, "logo_file");
      const bytes = file ? logos.get(file) : undefined;
      if (file && !bytes) throw new Error(`Logo ${file} is missing from the ZIP file.`);
      university = {
        row: {
          name,
          state: cell(row, "state"),
          city: cell(row, "city"),
          logo: null,
          logoIsOfficial: cell(info, "logo_type") === "officiel",
          website: null,
          isPublished: true,
          sortOrder: universities.size,
          extra: {},
        },
        logo: bytes ? readLogo(bytes) : null,
        programs: [],
      };
      universities.set(name, university);
    }
    university.programs.push({
      name: cell(row, "program_name"),
      level,
      category: cell(row, "category"),
      isPublished: true,
      sortOrder: university.programs.length,
      extra: buildExtra(row, programFields, testCodes, level),
      sourceIndex,
    });
  }

  return { fields: [...programFields, ...testFields], tests, universities: [...universities.values()] };
}

export async function loadSeed(workbook = DEFAULT_WORKBOOK, logos = DEFAULT_LOGOS) {
  return parseSeed(await readFile(workbook), await readFile(logos));
}

export type SeedCounts = { universities: number; programs: number; bachelor: number; master: number; tests: number; fields: number; logos: number };

async function countAll(store: CatalogStore): Promise<SeedCounts> {
  const [universities, programs, tests, fields] = await Promise.all([
    store.list("university"), store.list("program"), store.list("test"), store.list("field"),
  ]);
  return {
    universities: universities.length,
    programs: programs.length,
    bachelor: programs.filter((row) => row.level === "Bachelor").length,
    master: programs.filter((row) => row.level === "Master").length,
    tests: tests.length,
    fields: fields.length,
    logos: universities.filter((row) => row.logo).length,
  };
}

/** Replaces the workbook's values and keeps values of fields the admin added. */
function overwrite(stored: Extra, imported: Extra, keys: string[]): Extra {
  const next = { ...stored };
  for (const key of keys) delete next[key];
  return { ...next, ...imported };
}

export async function runSeed(store: CatalogStore, data: SeedData, { force = false } = {}) {
  return store.transaction(async (tx) => {
    const before = await countAll(tx);
    if (!force && (before.universities || before.programs || before.tests || before.fields)) {
      return { imported: false, counts: before };
    }

    const keysOf = (entity: Entity) => data.fields.filter((field) => field.entity === entity).map((field) => field.key);
    const programKeys = keysOf("program");
    const testKeys = keysOf("test");

    const fields = new Set((await tx.list("field")).map((field) => `${field.entity}.${field.key}`));
    await tx.createMany("field", data.fields.filter((field) => !fields.has(`${field.entity}.${field.key}`)));

    const tests = new Map((await tx.list("test")).map((test) => [test.code, test]));
    for (const test of data.tests) {
      const current = tests.get(test.code);
      if (current) await tx.update("test", current.id, { name: test.name, extra: overwrite(current.extra, test.extra, testKeys) });
    }
    await tx.createMany("test", data.tests.filter((test) => !tests.has(test.code)));

    const universities = new Map((await tx.list("university")).map((row) => [row.name, row]));
    const fresh: NewRow<"program">[] = [];
    for (const { row, logo, programs } of data.universities) {
      const current = universities.get(row.name);
      const saved = current
        ? await tx.update("university", current.id, { state: row.state, city: row.city, logoIsOfficial: row.logoIsOfficial })
        : await tx.create("university", row);
      if (logo) await tx.setLogo(saved.id, logo);

      const existing = current ? await tx.list("program", { universityId: saved.id }) : [];
      const byName = new Map(existing.map((item) => [JSON.stringify([item.name, item.level]), item]));
      for (const program of programs) {
        const match = byName.get(JSON.stringify([program.name, program.level]));
        if (match) {
          await tx.update("program", match.id, {
            category: program.category,
            sourceIndex: program.sourceIndex,
            extra: overwrite(match.extra, program.extra, programKeys),
          });
        } else {
          fresh.push({ ...program, universityId: saved.id });
        }
      }
    }
    await tx.createMany("program", fresh);

    return { imported: true, counts: await countAll(tx) };
  });
}
