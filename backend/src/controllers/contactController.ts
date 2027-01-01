import type { Request, Response } from "express";
import { requireProfile } from "../middleware/requireAuth.js";
import { sendStudentContact } from "../services/contactService.js";
import { sendError } from "../utils/http.js";

export async function sendContactMessage(req: Request, res: Response) {
  const result = await sendStudentContact(requireProfile(req), req.body);
  if (!result.ok) {
    return sendError(res, result.status, result.code, result.message);
  }

  return res.json({ sent: true });
}
