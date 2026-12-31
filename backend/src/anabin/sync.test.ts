import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { resetAnabinCatalogMemory, saveAnabinCatalog } from "./store.js";
import { syncAnabinCatalog } from "./sync.js";
import { emptyCatalog } from "./types.js";

describe("Anabin sync fallback", () => {
  it("keeps the last good snapshot when Anabin times out", async () => {
    const previousCwd = process.cwd();
    const temp = await mkdtemp(path.join(os.tmpdir(), "anabin-sync-"));
    process.chdir(temp);
    process.env.ANABIN_FORCE_MEMORY_STORE = "1";
    resetAnabinCatalogMemory();

    try {
      const snapshot = {
        ...emptyCatalog(),
        lastSyncedAt: "2026-12-20T00:00:00.000Z",
        status: "ok" as const,
        counts: { degrees: 1, institutions: 1, bac: 1 },
        degrees: [
          {
            id: "6729e73f4a3c434b0b3c0050",
            title: "Diplôme National d'Ingénieur",
            titleFr: "Diplôme National d'Ingénieur",
            titleDe: "",
            level: "Ingénieur",
            levelRaw: "Ingénieur",
            equivalence: "Entspricht",
            germanReference: "Master",
            fieldOfStudy: "Informatique",
            institutionIds: [],
            searchText: "ingenieur",
            officialUrl: "https://anabin.kmk.org/db/hochschulabschluesse?land=tun",
            hash: "degree",
          },
        ],
        institutions: [
          {
            id: "6729e7d34a3c434b0b3cda21",
            name: "Académie Navale",
            acronym: "",
            status: "H+" as const,
            sector: "Militaire" as const,
            typeLabel: "Militärhochschulen",
            city: "Tunis",
            website: "",
            parentId: "",
            parentName: "",
            degreeIds: [],
            searchText: "academie navale",
            officialUrl: "https://anabin.kmk.org/db/institutionen?land=tun",
            hash: "inst",
          },
        ],
        bac: [
          {
            id: "6729e86b4a3c434b0b3decbd",
            section: "Informatique",
            sectionRaw: "Section: Informatique",
            code: "TUN-BV08",
            accessRules: [],
            searchText: "informatique",
            officialUrl: "https://anabin.kmk.org/db/schulabschluesse-mit-hochschulzugang?land=tun",
            hash: "bac",
          },
        ],
      };

      await saveAnabinCatalog(snapshot);

      const catalog = await syncAnabinCatalog({
        degrees: async () => {
          throw new Error("Anabin timed out");
        },
        institutions: async () => [],
        certificates: async () => [],
        detail: async () => ({}),
      });

      assert.equal(catalog.status, "stale");
      assert.equal(catalog.lastSyncedAt, snapshot.lastSyncedAt);
      assert.equal(catalog.degrees[0]?.id, snapshot.degrees[0]?.id);
      assert.match(catalog.lastError, /timed out/);
    } finally {
      process.chdir(previousCwd);
      resetAnabinCatalogMemory();
    }
  });
});
