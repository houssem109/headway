import type { Response } from "express";
import type { ApiErrorCode, Profile, PublicUser } from "../types.js";
import { isProfileComplete } from "./profile.js";

export function sendError(
  res: Response,
  status: number,
  code: ApiErrorCode,
  message: string,
) {
  return res.status(status).json({ code, message });
}

export async function publicProfile(
  profile: Profile,
  emailVerified = true,
): Promise<PublicUser> {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
    extra: profile.extra ?? {},
    emailVerified,
    profileComplete: await isProfileComplete(profile),
  };
}

export function isSchemaMissing(error: { code?: string; message?: string } | null): boolean {
  return Boolean(
    error &&
      (error.code === "42P01" ||
        error.code === "PGRST205" ||
        error.message?.includes("does not exist") ||
        error.message?.includes("Could not find the table")),
  );
}

export function readErrorCode(error: unknown): string {
  return error && typeof error === "object" && "code" in error ? String(error.code) : "";
}
