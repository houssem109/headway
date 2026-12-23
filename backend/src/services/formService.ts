import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAdminClient } from "../lib/supabase.js";
import { isSchemaMissing } from "../utils/http.js";
import {
  defaultCatalog,
  readCatalog,
  type FormCatalog,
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

export async function loadCatalog(): Promise<FormCatalog> {
  if (memoryCatalog) {
    return memoryCatalog;
  }

  try {
    const tableCatalog = await readTableCatalog();
    if (tableCatalog && tableCatalog !== "missing") {
      memoryCatalog = tableCatalog;
      return tableCatalog;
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
    return fileCatalog;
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
