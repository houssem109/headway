import { syncAnabinCatalog } from "../src/anabin/sync.js";

const started = Date.now();
const catalog = await syncAnabinCatalog();
const statuses = catalog.institutions.reduce<Record<string, number>>((acc, item) => {
  const key = item.status || "none";
  acc[key] = (acc[key] || 0) + 1;
  return acc;
}, {});

console.log(
  JSON.stringify(
    {
      ms: Date.now() - started,
      status: catalog.status,
      lastSyncedAt: catalog.lastSyncedAt,
      lastError: catalog.lastError,
      counts: catalog.counts,
      statuses,
      bac: catalog.bac.map((item) => ({ section: item.section, code: item.code, id: item.id })),
      navale: catalog.institutions.find((item) => /Navale/i.test(item.name)),
      degree: catalog.degrees.find((item) => /Génie Informatique/i.test(item.titleFr)),
    },
    null,
    2,
  ),
);
