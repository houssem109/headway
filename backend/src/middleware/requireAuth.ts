import type { NextFunction, Request, Response } from "express";
import { ensureProfile } from "../services/profileService.js";
import { resolveSession } from "../services/authService.js";
import type { Profile } from "../types.js";
import { readErrorCode, sendError } from "../utils/http.js";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await resolveSession(req, res);
    if (!user) {
      return sendError(res, 401, "UNAUTHORIZED", "Please sign in.");
    }

    req.user = user;
    req.profile = await ensureProfile(user);

    if (!user.email_confirmed_at) {
      return sendError(res, 403, "EMAIL_NOT_VERIFIED", "Verify your email to continue.");
    }

    next();
  } catch (error) {
    if (readErrorCode(error) === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }

    return sendError(res, 500, "AUTH_FAILED", "Could not verify the session.");
  }
}

export function requireProfile(req: Request): Profile {
  if (!req.profile) {
    throw new Error("Missing authenticated profile.");
  }

  return req.profile;
}
