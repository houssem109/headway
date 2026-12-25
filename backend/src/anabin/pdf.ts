import { chromium, type Browser } from "playwright";
import { fetchAnabinDetail } from "./client.js";
import { officialFicheHtml } from "./ficheHtml.js";
import { renderFichePdf } from "./fichePdf.js";
import type { AnabinRecordType } from "./types.js";

const CACHE_TTL_MS = Number(process.env.ANABIN_PDF_CACHE_MS || 8 * 60 * 1000);
const PRINT_TIMEOUT_MS = 25_000;

type CacheEntry = { bytes: Buffer; expiresAt: number };

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<Buffer>>();
const hits = new Map<string, number[]>();

let browser: Browser | null = null;
let launching: Promise<Browser> | null = null;
let chromiumUnavailable = false;

const LAUNCH_ARGS = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"];

export class AnabinPdfError extends Error {
  status: number;
  code: string;

  constructor(code: string, message: string, status = 502) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true, args: LAUNCH_ARGS });
  } catch {
    try {
      return await chromium.launch({ headless: true, channel: "chrome", args: LAUNCH_ARGS });
    } catch {
      return await chromium.launch({ headless: true, channel: "msedge", args: LAUNCH_ARGS });
    }
  }
}

async function getBrowser() {
  if (browser?.isConnected()) {
    return browser;
  }

  if (!launching) {
    launching = launchBrowser()
      .then((instance) => {
        browser = instance;
        return instance;
      })
      .finally(() => {
        launching = null;
      });
  }

  return launching;
}

export function pdfCacheKey(type: AnabinRecordType, id: string) {
  return `${type}:${id}`;
}

export function readPdfCache(key: string, now = Date.now()): Buffer | null {
  const entry = cache.get(key);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= now) {
    cache.delete(key);
    return null;
  }
  return entry.bytes;
}

export function writePdfCache(key: string, bytes: Buffer, now = Date.now(), ttl = CACHE_TTL_MS) {
  cache.set(key, { bytes, expiresAt: now + ttl });
}

export function clearPdfCache() {
  cache.clear();
  inflight.clear();
}

export function allowPdfRequest(ip: string, now = Date.now(), limit = 12, windowMs = 60_000) {
  const recent = (hits.get(ip) || []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

async function printWithBrowser(html: string): Promise<Buffer> {
  const instance = await getBrowser();
  const page = await instance.newPage();

  try {
    page.setDefaultTimeout(PRINT_TIMEOUT_MS);
    await page.setContent(html, { waitUntil: "load", timeout: PRINT_TIMEOUT_MS });
    const bytes = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "16mm", bottom: "16mm", left: "14mm", right: "14mm" },
    });
    return Buffer.from(bytes);
  } finally {
    await page.close();
  }
}

async function printLiveFiche(type: AnabinRecordType, id: string): Promise<Buffer> {
  const detail = await fetchAnabinDetail(type, id);
  const forceBuiltin = process.env.ANABIN_PDF_ENGINE === "pdfkit";

  if (!forceBuiltin && !chromiumUnavailable) {
    try {
      return await printWithBrowser(officialFicheHtml(type, detail));
    } catch (error) {
      chromiumUnavailable = true;
      console.error("Anabin Chromium print is unavailable. Writing the fiche PDF directly.", error);
    }
  }

  return renderFichePdf(type, detail);
}

export async function getAnabinPdf(
  type: AnabinRecordType,
  id: string,
  printer: (type: AnabinRecordType, id: string) => Promise<Buffer> = printLiveFiche,
): Promise<Buffer> {
  const key = pdfCacheKey(type, id);
  const cached = readPdfCache(key);
  if (cached) {
    return cached;
  }

  const pending = inflight.get(key);
  if (pending) {
    return pending;
  }

  const task = printer(type, id)
    .then((bytes) => {
      if (bytes.subarray(0, 5).toString() !== "%PDF-") {
        throw new AnabinPdfError("ANABIN_PDF_FAILED", "Anabin did not return a PDF.");
      }
      writePdfCache(key, bytes);
      return bytes;
    })
    .catch((error) => {
      if (error instanceof AnabinPdfError) {
        throw error;
      }
      console.error("Anabin PDF print failed.", error);
      throw new AnabinPdfError(
        "ANABIN_PDF_FAILED",
        "The Anabin fiche could not be printed. Open the official record and try again.",
      );
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, task);
  return task;
}

export async function closeAnabinBrowser() {
  if (browser) {
    await browser.close();
    browser = null;
  }
}
