import type { Response } from "express";
import { env } from "../config/env.js";

export const ACCESS_COOKIE = "headaway_access";
export const REFRESH_COOKIE = "headaway_refresh";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.isProduction,
    path: "/",
    maxAge: 60 * 60 * 24 * 7 * 1000,
  };
}

export function setSessionCookies(
  res: Response,
  session: { access_token: string; refresh_token: string },
) {
  res.cookie(ACCESS_COOKIE, session.access_token, cookieOptions());
  res.cookie(REFRESH_COOKIE, session.refresh_token, cookieOptions());
}

export function clearSessionCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { path: "/" });
  res.clearCookie(REFRESH_COOKIE, { path: "/" });
}
