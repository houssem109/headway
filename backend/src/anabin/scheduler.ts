import cron from "node-cron";
import { env } from "../config/env.js";
import { loadAnabinCatalog } from "./store.js";
import { syncAnabinCatalog } from "./sync.js";

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export async function startAnabinScheduler() {
  const catalog = await loadAnabinCatalog();
  const last = catalog.lastSyncedAt ? Date.parse(catalog.lastSyncedAt) : 0;
  const stale = !last || Date.now() - last > STALE_AFTER_MS || !catalog.degrees.length;

  if (stale) {
    void syncAnabinCatalog();
  }

  if (cron.validate(env.anabinSyncCron)) {
    cron.schedule(env.anabinSyncCron, () => {
      void syncAnabinCatalog();
    });
    console.log(`Anabin Tunisia sync scheduled with "${env.anabinSyncCron}".`);
  } else {
    console.log(`Anabin sync cron "${env.anabinSyncCron}" is invalid. Daily refresh is off.`);
  }
}
