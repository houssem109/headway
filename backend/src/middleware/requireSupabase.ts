import type { NextFunction, Request, Response } from "express";
import { isSupabaseConfigured } from "../config/env.js";
import { sendError } from "../utils/http.js";

export function requireSupabase(_req: Request, res: Response, next: NextFunction) {
  if (!isSupabaseConfigured()) {
    return sendError(
      res,
      503,
      "SUPABASE_NOT_CONFIGURED",
      "Add the Supabase keys to backend/.env.",
    );
  }

  next();
}
