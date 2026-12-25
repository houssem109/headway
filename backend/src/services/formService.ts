import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAdminClient } from "../lib/supabase.js";
import { isSchemaMissing } from "../utils/http.js";
import {
  defaultCatalog,
  readCatalog,
  type FormCatalog,
  type FormField,
} from "../utils/forms.js";

const CATALOG_ID = "default";
const FILE_PATH = path.join(process.cwd(), "data", "form-catalog.json");

let memoryCatalog: FormCatalog | null = null;
let warnedMissingTable = false;

async function readFileCatalog(): Promise<FormCatalog | null> {
  try {
    const raw = await readFile(FILE_PATH, "utf8");
    return readCatalog(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function writeFileCatalog(catalog: FormCatalog) {
  await mkdir(path.dirname(FILE_PATH), { recursive: true });
  await writeFile(FILE_PATH, JSON.stringify(catalog, null, 2), "utf8");
}

async function readTableCatalog(): Promise<FormCatalog | "missing" | null> {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from("form_catalog")
    .select("catalog")
    .eq("id", CATALOG_ID)
    .maybeSingle();

  if (error) {
    if (isSchemaMissing(error)) {
      return "missing";
    }
    throw error;
  }

  if (!data) {
    return null;
  }

  return readCatalog(data.catalog);
}

async function writeTableCatalog(catalog: FormCatalog): Promise<boolean> {
  const admin = getAdminClient();
  const { error } = await admin.from("form_catalog").upsert({
    id: CATALOG_ID,
    catalog,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    if (isSchemaMissing(error)) {
      return false;
    }
    throw error;
  }

  return true;
}

function documentFileField(
  key: string,
  showWhenKey: string,
  label: FormField["label"],
): FormField {
  return {
    id: key,
    key,
    type: "file",
    required: true,
    label,
    placeholder: {
      en: "Upload any files",
      fr: "Téléversez n'importe quels fichiers",
      ar: "ارفع أي ملفات",
    },
    options: [],
    showWhen: { key: showWhenKey },
  };
}

const DOCUMENT_FILE_FIELDS = [
  {
    after: "diploma",
    field: documentFileField("diplomaFile", "diploma", {
      en: "Diploma file",
      fr: "Fichier du diplôme",
      ar: "ملف الشهادة",
    }),
  },
  {
    after: "transcripts",
    field: documentFileField("transcriptsFile", "transcripts", {
      en: "Transcripts file",
      fr: "Fichier des relevés",
      ar: "ملف كشوف الأعداد",
    }),
  },
  {
    after: "languageCertificate",
    field: documentFileField("languageCertificateFile", "languageCertificate", {
      en: "Language certificate file",
      fr: "Fichier du certificat de langue",
      ar: "ملف شهادة اللغة",
    }),
  },
] as const;

async function withDocumentUpload(catalog: FormCatalog): Promise<FormCatalog> {
  const documents = catalog.steps.find((step) => step.id === "documents");
  if (!documents) {
    return catalog;
  }

  const fields = [...documents.fields];
  let changed = false;

  for (const item of DOCUMENT_FILE_FIELDS) {
    if (!fields.some((field) => field.key === item.after)) {
      continue;
    }
    const existing = fields.find((field) => field.key === item.field.key);
    if (existing) {
      if (existing.placeholder.en === "Upload any file") {
        existing.placeholder = item.field.placeholder;
        changed = true;
      }
      if (existing.showWhen?.key !== item.after) {
        existing.showWhen = { key: item.after };
        changed = true;
      }
      continue;
    }
    const index = fields.findIndex((field) => field.key === item.after);
    fields.splice(index + 1, 0, item.field);
    changed = true;
  }

  if (!changed) {
    return catalog;
  }

  const next = {
    ...catalog,
    steps: catalog.steps.map((step) => (step.id === "documents" ? { ...step, fields } : step)),
  };
  return saveCatalog(next);
}

function addressField(): FormField {
  return {
    id: "address",
    key: "address",
    type: "text",
    required: true,
    label: {
      en: "Address",
      fr: "Adresse",
      ar: "العنوان",
    },
    placeholder: {
      en: "Street and number",
      fr: "Rue et numéro",
      ar: "الشارع والرقم",
    },
    options: [],
    showWhen: { key: "preferredCity" },
  };
}

async function withCityAddress(catalog: FormCatalog): Promise<FormCatalog> {
  const university = catalog.steps.find((step) => step.id === "university");
  if (!university) {
    return catalog;
  }

  const hasCity = university.fields.some((field) => field.key === "preferredCity");
  const hasAddress = university.fields.some((field) => field.key === "address");
  if (!hasCity || hasAddress) {
    return catalog;
  }

  const next = {
    ...catalog,
    steps: catalog.steps.map((step) => {
      if (step.id !== "university") {
        return step;
      }
      const cityIndex = step.fields.findIndex((field) => field.key === "preferredCity");
      const fields = [...step.fields];
      fields.splice(cityIndex + 1, 0, addressField());
      return { ...step, fields };
    }),
  };
  return saveCatalog(next);
}

async function withCatalogExamples(catalog: FormCatalog): Promise<FormCatalog> {
  return withCityAddress(await withDocumentUpload(catalog));
}

export async function loadCatalog(): Promise<FormCatalog> {
  if (memoryCatalog) {
    return withCatalogExamples(memoryCatalog);
  }

  try {
    const tableCatalog = await readTableCatalog();
    if (tableCatalog && tableCatalog !== "missing") {
      memoryCatalog = tableCatalog;
      return withCatalogExamples(tableCatalog);
    }

    if (tableCatalog === null) {
      const seeded = defaultCatalog();
      const saved = await writeTableCatalog(seeded);
      if (saved) {
        memoryCatalog = seeded;
        return seeded;
      }
    }

    if (tableCatalog === "missing" && !warnedMissingTable) {
      warnedMissingTable = true;
      console.log("form_catalog table is missing. Using backend/data/form-catalog.json until the schema is updated.");
    }
  } catch (error) {
    if (!isSchemaMissing(error as { code?: string; message?: string })) {
      console.log("Could not read the form catalog from the database. Using the local copy.");
    }
  }

  const fileCatalog = await readFileCatalog();
  if (fileCatalog) {
    memoryCatalog = fileCatalog;
    return withCatalogExamples(fileCatalog);
  }

  const seeded = defaultCatalog();
  await writeFileCatalog(seeded);
  memoryCatalog = seeded;
  return seeded;
}

export async function saveCatalog(catalog: FormCatalog): Promise<FormCatalog> {
  memoryCatalog = catalog;

  try {
    const saved = await writeTableCatalog(catalog);
    if (saved) {
      return catalog;
    }
  } catch {
    console.log("Could not save the form catalog to the database. Saving the local copy.");
  }

  await writeFileCatalog(catalog);
  return catalog;
}
