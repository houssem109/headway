import type { Request, Response } from "express";
import { isSupabaseConfigured } from "../config/env.js";
import { isPrismaEnabled } from "../lib/prisma.js";

export function getHealth(_req: Request, res: Response) {
  res.json({
    ok: true,
    supabase: isSupabaseConfigured(),
    database: isPrismaEnabled(),
  });
}
