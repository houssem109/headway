import { isSupabaseConfigured } from "../config/env.js";
import { readLocalAnabinCatalog } from "../db/seedFromLocal.js";
import { getPrisma, isPrismaEnabled } from "../lib/prisma.js";
import { getAdminClient } from "../lib/supabase.js";
import { emptyCatalog, institutionPageUrl, isAnabinId, type AnabinCatalog } from "./types.js";

const CATALOG_ID = "tunisia";

let memoryCatalog: AnabinCatalog | null = null;

/** Older syncs stored the Tunisia list URL. Fill the institution page from the saved id. */
export function withInstitutionPages(catalog: AnabinCatalog): AnabinCatalog {
  let changed = false;
  const institutions = catalog.institutions.map((institution) => {
    if (!isAnabinId(institution.id)) {
      return institution;
    }
    const officialUrl = institutionPageUrl(institution.id);
    if (institution.officialUrl === officialUrl) {
      return institution;
    }
    changed = true;
    return { ...institution, officialUrl };
  });
  return changed ? { ...catalog, institutions } : catalog;
}

function isCatalog(value: unknown): value is AnabinCatalog {
  if (!value || typeof value !== "object") {
    return false;
  }

  const catalog = value as AnabinCatalog;
  return Array.isArray(catalog.degrees) && Array.isArray(catalog.institutions) && Array.isArray(catalog.bac);
}

function useMemoryStore() {
  return process.env.ANABIN_FORCE_MEMORY_STORE === "1";
}

export async function loadAnabinCatalog(): Promise<AnabinCatalog> {
  if (memoryCatalog) {
    return memoryCatalog;
  }

  if (useMemoryStore()) {
    memoryCatalog = emptyCatalog();
    return memoryCatalog;
  }

  if (!isPrismaEnabled()) {
    // Another backend may already have stored the catalog in the database.
    const stored = isSupabaseConfigured()
      ? (await getAdminClient().from("anabin_catalog").select("catalog").eq("id", CATALOG_ID).maybeSingle())
          .data?.catalog
      : null;
    memoryCatalog = withInstitutionPages(
      isCatalog(stored) ? stored : (await readLocalAnabinCatalog()) || emptyCatalog(),
    );
    return memoryCatalog;
  }

  const row = await getPrisma().anabinCatalog.findUnique({ where: { id: CATALOG_ID } });
  memoryCatalog = withInstitutionPages(row && isCatalog(row.catalog) ? row.catalog : emptyCatalog());
  return memoryCatalog;
}

export async function saveAnabinCatalog(catalog: AnabinCatalog): Promise<void> {
  if (useMemoryStore()) {
    memoryCatalog = catalog;
    return;
  }

  if (!isPrismaEnabled()) {
    memoryCatalog = catalog;
    if (isSupabaseConfigured()) {
      // Ignored while the table does not exist yet; the catalog stays in memory.
      await getAdminClient().from("anabin_catalog").upsert({
        id: CATALOG_ID,
        catalog,
        updated_at: new Date().toISOString(),
      });
    }
    return;
  }

  await getPrisma().anabinCatalog.upsert({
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
  memoryCatalog = catalog;
}

export function peekAnabinCatalog(): AnabinCatalog | null {
  return memoryCatalog;
}

export function resetAnabinCatalogMemory() {
  memoryCatalog = null;
}
