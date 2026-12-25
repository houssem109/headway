import {
  fetchAnabinDetail,
  fetchTunisiaCertificates,
  fetchTunisiaList,
  mapPool,
} from "./client.js";
import { normalizeBac, normalizeDegree, normalizeInstitution, reuseUnchanged } from "./normalize.js";
import { loadAnabinCatalog, saveAnabinCatalog } from "./store.js";
import { ANABIN_SOURCES, emptyCatalog, type AnabinCatalog } from "./types.js";

export type SyncFetchers = {
  degrees: () => Promise<Record<string, unknown>[]>;
  institutions: () => Promise<Record<string, unknown>[]>;
  certificates: () => Promise<Record<string, unknown>[]>;
  detail: (id: string) => Promise<Record<string, unknown>>;
};

const defaultFetchers: SyncFetchers = {
  degrees: () => fetchTunisiaList("degree"),
  institutions: () => fetchTunisiaList("institution"),
  certificates: fetchTunisiaCertificates,
  detail: (id) => fetchAnabinDetail("bac", id),
};

let running: Promise<AnabinCatalog> | null = null;

function bacChildren(certificates: Record<string, unknown>[]): string[] {
  const parent = certificates.find((item) =>
    /baccalaur/i.test(String(item.nameShort || "")),
  );
  const children = Array.isArray(parent?.children) ? parent.children : [];
  return children
    .map((child) => {
      if (typeof child === "string") return child;
      if (child && typeof child === "object") {
        const record = child as { _id?: string; id?: string };
        return String(record._id || record.id || "");
      }
      return "";
    })
    .filter(Boolean);
}

export async function syncAnabinCatalog(
  fetchers: SyncFetchers = defaultFetchers,
): Promise<AnabinCatalog> {
  if (running) {
    return running;
  }

  running = runSync(fetchers).finally(() => {
    running = null;
  });
  return running;
}

async function runSync(fetchers: SyncFetchers): Promise<AnabinCatalog> {
  const previous = await loadAnabinCatalog();
  const started: AnabinCatalog = {
    ...previous,
    status: "running",
    lastError: "",
    sources: { ...ANABIN_SOURCES },
  };
  await saveAnabinCatalog(started);

  try {
    const [degreeRows, institutionRows, certificateRows] = await Promise.all([
      fetchers.degrees(),
      fetchers.institutions(),
      fetchers.certificates(),
    ]);

    const childIds = bacChildren(certificateRows || []);
    const bacRows = await mapPool(childIds, 3, (id) => fetchers.detail(id));

    const degrees = (degreeRows || [])
      .map((row) => normalizeDegree(row))
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
    const institutions = (institutionRows || [])
      .map((row) => normalizeInstitution(row))
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
    const bac = bacRows
      .map((row) => normalizeBac(row))
      .filter((row): row is NonNullable<typeof row> => Boolean(row));

    if (!degrees.length || !institutions.length || !bac.length) {
      throw new Error("Anabin returned an incomplete Tunisia snapshot.");
    }

    const degreeDiff = reuseUnchanged(previous.degrees, degrees);
    const institutionDiff = reuseUnchanged(previous.institutions, institutions);
    const bacDiff = reuseUnchanged(previous.bac, bac);

    const catalog: AnabinCatalog = {
      lastSyncedAt: new Date().toISOString(),
      status: "ok",
      lastError: "",
      counts: {
        degrees: degreeDiff.records.length,
        institutions: institutionDiff.records.length,
        bac: bacDiff.records.length,
      },
      sources: { ...ANABIN_SOURCES },
      degrees: degreeDiff.records,
      institutions: institutionDiff.records,
      bac: bacDiff.records,
    };

    await saveAnabinCatalog(catalog);
    console.log(
      `Anabin sync saved ${catalog.counts.degrees} degrees, ${catalog.counts.institutions} institutions, ${catalog.counts.bac} bac fiches. Unchanged: ${degreeDiff.unchanged + institutionDiff.unchanged + bacDiff.unchanged}.`,
    );
    return catalog;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Anabin sync failed.";
    const fallback = previous.lastSyncedAt ? previous : emptyCatalog();
    const catalog: AnabinCatalog = {
      ...fallback,
      status: fallback.lastSyncedAt ? "stale" : "error",
      lastError: message,
      sources: { ...ANABIN_SOURCES },
    };
    await saveAnabinCatalog(catalog);
    console.log(`Anabin sync failed. Serving the last good snapshot. ${message}`);
    return catalog;
  }
}

export function isSyncRunning() {
  return Boolean(running);
}
