import type { Request, Response } from "express";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearSessionCookies,
  setSessionCookies,
} from "../lib/cookies.js";
import { getAdminClient, getAnonClient } from "../lib/supabase.js";
import { readString } from "../utils/validate.js";

export async function resolveSession(req: Request, res: Response) {
  const admin = getAdminClient();
  const anon = getAnonClient();
  const accessToken = readString(req.cookies?.[ACCESS_COOKIE]);
  const refreshToken = readString(req.cookies?.[REFRESH_COOKIE]);

  if (accessToken) {
    const { data, error } = await admin.auth.getUser(accessToken);
    if (!error && data.user) {
      return data.user;
    }
  }

  if (!refreshToken) {
    return null;
  }

  const { data, error } = await anon.auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (error || !data.session || !data.user) {
    clearSessionCookies(res);
    return null;
  }

  setSessionCookies(res, data.session);
  return data.user;
}
