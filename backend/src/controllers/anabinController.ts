import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import { allowPdfRequest, AnabinPdfError, getAnabinPdf } from "../anabin/pdf.js";
import { loadAnabinCatalog } from "../anabin/store.js";
import { isSyncRunning, syncAnabinCatalog } from "../anabin/sync.js";
import { isAnabinId, isAnabinType } from "../anabin/types.js";
import { sendError } from "../utils/http.js";

function catalogEtag(payload: string) {
  return `"${createHash("sha1").update(payload).digest("hex")}"`;
}

export async function getAnabinCatalog(req: Request, res: Response) {
  const catalog = await loadAnabinCatalog();
  if (!catalog.lastSyncedAt || (!catalog.degrees.length && !catalog.institutions.length)) {
    return sendError(
      res,
      503,
      "ANABIN_UNAVAILABLE",
      "The Tunisia Anabin catalog is not ready yet. Try again shortly.",
    );
  }

  const strip = <T extends { hash: string }>(record: T) => {
    const { hash: _hash, ...rest } = record;
    return rest;
  };

  const body = {
    lastSyncedAt: catalog.lastSyncedAt,
    status: catalog.status,
    lastError: catalog.lastError,
    counts: catalog.counts,
    sources: catalog.sources,
    degrees: catalog.degrees.map(strip),
    institutions: catalog.institutions.map(strip),
    bac: catalog.bac.map(strip),
  };
  const payload = JSON.stringify(body);
  const etag = catalogEtag(payload);

  res.setHeader("ETag", etag);
  res.setHeader("Cache-Control", "private, max-age=60");

  if (req.headers["if-none-match"] === etag) {
    return res.status(304).end();
  }

  return res.type("json").send(payload);
}

export async function getAnabinPdfFile(req: Request, res: Response) {
  const type = String(req.params.type || "");
  const anabinId = String(req.params.anabinId || "");

  if (!isAnabinType(type) || !isAnabinId(anabinId)) {
    return sendError(res, 400, "VALIDATION", "Choose a valid Anabin fiche.");
  }

  const ip = req.ip || req.socket.remoteAddress || "unknown";
  if (!allowPdfRequest(ip)) {
    return sendError(res, 429, "ANABIN_RATE_LIMIT", "Too many Anabin PDF requests. Wait a minute and try again.");
  }

  try {
    const bytes = await getAnabinPdf(type, anabinId);
    const download = String(req.query.download || "") === "1";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename="anabin-${type}-${anabinId}.pdf"`,
    );
    return res.send(bytes);
  } catch (error) {
    if (error instanceof AnabinPdfError) {
      return sendError(res, error.status, "ANABIN_PDF_FAILED", error.message);
    }
    return sendError(
      res,
      502,
      "ANABIN_PDF_FAILED",
      "The Anabin fiche could not be printed. Open the official record and try again.",
    );
  }
}

export async function getAnabinSyncStatus(_req: Request, res: Response) {
  const catalog = await loadAnabinCatalog();
  return res.json({
    lastSyncedAt: catalog.lastSyncedAt,
    status: isSyncRunning() ? "running" : catalog.status,
    lastError: catalog.lastError,
    counts: catalog.counts,
    sources: catalog.sources,
  });
}

export async function postAnabinSync(_req: Request, res: Response) {
  const catalog = await syncAnabinCatalog();
  return res.json({
    lastSyncedAt: catalog.lastSyncedAt,
    status: catalog.status,
    lastError: catalog.lastError,
    counts: catalog.counts,
    sources: catalog.sources,
  });
}
