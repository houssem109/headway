import type { NextFunction, Request, Response } from "express";
import { sendError } from "../utils/http.js";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof SyntaxError) {
    return sendError(res, 400, "VALIDATION", "Send valid JSON.");
  }

  return sendError(res, 500, "AUTH_FAILED", "Request failed.");
}
