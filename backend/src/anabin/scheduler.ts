import cron from "node-cron";
import { env } from "../config/env.js";
import { loadAnabinCatalog } from "./store.js";
import { syncAnabinCatalog } from "./sync.js";

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

function runSync() {
  syncAnabinCatalog().catch((error: unknown) => {
    console.log("Anabin sync could not run.", error instanceof Error ? error.message : error);
  });
}

export async function startAnabinScheduler() {
  if (cron.validate(env.anabinSyncCron)) {
    cron.schedule(env.anabinSyncCron, runSync);
    console.log(`Anabin Tunisia sync scheduled with "${env.anabinSyncCron}".`);
  } else {
    console.log(`Anabin sync cron "${env.anabinSyncCron}" is invalid. Daily refresh is off.`);
  }

  try {
    const catalog = await loadAnabinCatalog();
    const last = catalog.lastSyncedAt ? Date.parse(catalog.lastSyncedAt) : 0;
    const stale = !last || Date.now() - last > STALE_AFTER_MS || !catalog.degrees.length;

    if (stale) {
      runSync();
    }
  } catch (error) {
    console.log("Could not load the Anabin catalog.", error instanceof Error ? error.message : error);
  }
}
