import type { Request, Response } from "express";
import { isSupabaseConfigured } from "../config/env.js";

export function getHealth(_req: Request, res: Response) {
  res.json({
    ok: true,
    supabase: isSupabaseConfigured(),
  });
}
