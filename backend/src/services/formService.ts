import { readLocalFormCatalog } from "../db/seedFromLocal.js";
import { getPrisma, isPrismaEnabled } from "../lib/prisma.js";
import { getAdminClient } from "../lib/supabase.js";
import { isSchemaMissing } from "../utils/http.js";
import {
  defaultCatalog,
  readCatalog,
  type FormCatalog,
  type FormField,
} from "../utils/forms.js";

const CATALOG_ID = "default";

let memoryCatalog: FormCatalog | null = null;

async function readTableCatalog(): Promise<FormCatalog | "missing" | null> {
  if (!isPrismaEnabled()) {
    // Same database through the Supabase API until DATABASE_URL is set.
    const { data, error } = await getAdminClient()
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
    return data ? parseStoredCatalog(data.catalog) : null;
  }

  const row = await getPrisma().formCatalog.findUnique({ where: { id: CATALOG_ID } });
  return row ? parseStoredCatalog(row.catalog) : null;
}

function parseStoredCatalog(value: unknown): FormCatalog {
  const catalog = readCatalog(value);
  if (!catalog) {
    // Never replace a stored catalog we failed to read with the default one.
    throw new Error("The stored form catalog could not be read.");
  }
  return catalog;
}

async function writeTableCatalog(catalog: FormCatalog): Promise<void> {
  if (!isPrismaEnabled()) {
    const { error } = await getAdminClient().from("form_catalog").upsert({
      id: CATALOG_ID,
      catalog,
      updated_at: new Date().toISOString(),
    });
    if (error && !isSchemaMissing(error)) {
      throw error;
    }
    return;
  }

  await getPrisma().formCatalog.upsert({
    where: { id: CATALOG_ID },
    create: {
      id: CATALOG_ID,
      catalog,
    },
    update: {
      catalog,
      updatedAt: new Date(),
    },
  });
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

  const tableCatalog = await readTableCatalog();
  if (tableCatalog === "missing") {
    memoryCatalog = (await readLocalFormCatalog()) || defaultCatalog();
    return withCatalogExamples(memoryCatalog);
  }

  if (tableCatalog) {
    memoryCatalog = tableCatalog;
    return withCatalogExamples(tableCatalog);
  }

  return saveCatalog(defaultCatalog());
}

export async function saveCatalog(catalog: FormCatalog): Promise<FormCatalog> {
  await writeTableCatalog(catalog);
  memoryCatalog = catalog;
  return catalog;
}
