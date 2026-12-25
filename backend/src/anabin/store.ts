import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAdminClient } from "../lib/supabase.js";
import { isSchemaMissing } from "../utils/http.js";
import { isSupabaseConfigured } from "../config/env.js";
import { emptyCatalog, type AnabinCatalog } from "./types.js";

const CATALOG_ID = "tunisia";

let memoryCatalog: AnabinCatalog | null = null;
let warnedMissingTable = false;

function catalogPath() {
  return path.join(process.cwd(), "data", "anabin-catalog.json");
}

function isCatalog(value: unknown): value is AnabinCatalog {
  if (!value || typeof value !== "object") {
    return false;
  }

  const catalog = value as AnabinCatalog;
  return Array.isArray(catalog.degrees) && Array.isArray(catalog.institutions) && Array.isArray(catalog.bac);
}

async function readFileCatalog(): Promise<AnabinCatalog | null> {
  try {
    const raw = await readFile(catalogPath(), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return isCatalog(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function writeFileCatalog(catalog: AnabinCatalog) {
  const filePath = catalogPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(catalog), "utf8");
}

function useDatabaseStore() {
  return isSupabaseConfigured() && process.env.ANABIN_FORCE_FILE_STORE !== "1";
}

async function readTableCatalog(): Promise<AnabinCatalog | "missing" | null> {
  if (!useDatabaseStore()) {
    return "missing";
  }

  const admin = getAdminClient();
  const { data, error } = await admin
    .from("anabin_catalog")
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

  return isCatalog(data.catalog) ? data.catalog : null;
}

async function writeTableCatalog(catalog: AnabinCatalog): Promise<boolean> {
  if (!useDatabaseStore()) {
    return false;
  }

  const admin = getAdminClient();
  const { error } = await admin.from("anabin_catalog").upsert({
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

export async function loadAnabinCatalog(): Promise<AnabinCatalog> {
  if (memoryCatalog) {
    return memoryCatalog;
  }

  try {
    const table = await readTableCatalog();
    if (table && table !== "missing") {
      memoryCatalog = table;
      return table;
    }
    if (table === "missing" && !warnedMissingTable) {
      warnedMissingTable = true;
      console.log("anabin_catalog table is missing. Using the local Anabin cache file.");
    }
  } catch (error) {
    console.log("Could not read the Anabin catalog from the database.", error);
  }

  memoryCatalog = (await readFileCatalog()) || emptyCatalog();
  return memoryCatalog;
}

export async function saveAnabinCatalog(catalog: AnabinCatalog): Promise<void> {
  memoryCatalog = catalog;

  try {
    const stored = await writeTableCatalog(catalog);
    if (stored) {
      await writeFileCatalog(catalog);
      return;
    }
  } catch (error) {
    console.log("Could not save the Anabin catalog to the database.", error);
  }

  await writeFileCatalog(catalog);
}

export function peekAnabinCatalog(): AnabinCatalog | null {
  return memoryCatalog;
}

export function resetAnabinCatalogMemory() {
  memoryCatalog = null;
}
