import type { Request, Response } from "express";
import { requireProfile } from "../middleware/requireAuth.js";
import { getStudentFile, MAX_FILE_BYTES, saveStudentFile } from "../services/fileService.js";
import { loadCatalog } from "../services/formService.js";
import { sendError } from "../utils/http.js";

function findFormField(formId: string, fieldKey: string, catalog: Awaited<ReturnType<typeof loadCatalog>>) {
  const form = formId === "profile" ? catalog.profile : catalog.steps.find((step) => step.id === formId);
  const field = form?.fields.find((item) => item.key === fieldKey);
  return { form, field };
}

export async function uploadStudentFile(req: Request, res: Response) {
  const profile = requireProfile(req);
  const formId = String(req.params.id || "");
  const fieldKey = String(req.body?.fieldKey || "").trim();
  const file = req.file;

  if (!file || !fieldKey) {
    return sendError(res, 400, "VALIDATION", "Choose a file to upload.");
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return sendError(res, 400, "VALIDATION", "The file must be 10 MB or smaller.");
  }

  try {
    const catalog = await loadCatalog();
    const { form, field } = findFormField(formId, fieldKey, catalog);
    if (!form || !field || field.type !== "file") {
      return sendError(res, 400, "VALIDATION", "This field does not accept files.");
    }

    const saved = await saveStudentFile({
      studentId: profile.id,
      formId: form.id,
      fieldKey: field.key,
      fileName: file.originalname,
      mimeType: file.mimetype,
      bytes: file.buffer,
    });

    return res.json(saved);
  } catch (error) {
    if (error instanceof Error && error.name === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }
    return sendError(res, 500, "FORM_FAILED", "Could not save this file.");
  }
}

export async function downloadStudentFile(req: Request, res: Response) {
  const profile = requireProfile(req);
  const fileId = String(req.params.fileId || "");

  try {
    const file = await getStudentFile(profile.id, fileId);
    if (!file) {
      return sendError(res, 404, "VALIDATION", "This file does not exist.");
    }

    const bytes = Buffer.from(file.content_base64, "base64");
    res.setHeader("Content-Type", file.mime_type || "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${file.file_name.replace(/"/g, "")}"`,
    );
    res.setHeader("Content-Length", String(bytes.length));
    return res.send(bytes);
  } catch (error) {
    if (error instanceof Error && error.name === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }
    return sendError(res, 500, "FORM_FAILED", "Could not load this file.");
  }
}
