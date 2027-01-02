import type { Request, Response } from "express";
import { clearSessionCookies, setSessionCookies } from "../lib/cookies.js";
import { getAdminClient, getAnonClient } from "../lib/supabase.js";
import { requireProfile } from "../middleware/requireAuth.js";
import { ensureProfile } from "../services/profileService.js";
import {
  confirmEmail,
  deleteUnconfirmedUser,
  findAuthUserByEmail,
  issuePasswordResetCode,
  issueVerificationCode,
  resendPasswordResetCode,
  resendPendingCode,
  verifyPendingCode,
} from "../services/verificationService.js";
import {
  deletePending,
  getPending,
  readPendingPassword,
} from "../services/pendingRegistration.js";
import { publicProfile, readErrorCode, sendError } from "../utils/http.js";
import { isValidEmail, readString } from "../utils/validate.js";

function isEmailConfirmed(user: { email_confirmed_at?: string | null }) {
  return Boolean(user.email_confirmed_at);
}

async function openSession(res: Response, email: string, password: string) {
  const anon = getAnonClient();
  const { data, error } = await anon.auth.signInWithPassword({ email, password });
  if (error || !data.session || !data.user) {
    return null;
  }

  const profile = await ensureProfile(data.user);
  setSessionCookies(res, data.session);
  return await publicProfile(profile, true);
}

export async function register(req: Request, res: Response) {
  const email = readString(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!isValidEmail(email) || password.length < 8) {
    return sendError(
      res,
      400,
      "VALIDATION",
      "Enter a valid email and a password of at least 8 characters.",
    );
  }

  try {
    const existing = await findAuthUserByEmail(email);
    if (existing && isEmailConfirmed(existing)) {
      return sendError(res, 409, "EMAIL_TAKEN", "This email is already registered.");
    }

    if (existing && !isEmailConfirmed(existing)) {
      const removed = await deleteUnconfirmedUser(existing.id);
      if (!removed) {
        return sendError(res, 500, "REGISTER_FAILED", "Could not start registration.");
      }
    }

    const sent = await issueVerificationCode({ email, password, mode: "register" });
    if (sent.status === "failed") {
      return sendError(
        res,
        502,
        "EMAIL_SEND_FAILED",
        "Could not send the verification code.",
      );
    }

    return res.status(201).json({
      needsVerification: true,
      email,
      previewUrl: sent.previewUrl,
    });
  } catch (error) {
    if (readErrorCode(error) === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }

    return sendError(res, 500, "REGISTER_FAILED", "Could not start registration.");
  }
}

export async function login(req: Request, res: Response) {
  const email = readString(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!isValidEmail(email) || !password) {
    return sendError(res, 400, "VALIDATION", "Enter your email and password.");
  }

  const anon = getAnonClient();
  const { data, error } = await anon.auth.signInWithPassword({ email, password });

  if (error || !data.session || !data.user) {
    const unconfirmed = /confirm/i.test(error?.message ?? "");
    if (unconfirmed) {
      try {
        const existing = await findAuthUserByEmail(email);
        const sent = await issueVerificationCode({
          email,
          password,
          mode: "confirm",
          ...(existing?.id ? { userId: existing.id } : {}),
        });
        if (sent.status === "failed") {
          return sendError(
            res,
            502,
            "EMAIL_SEND_FAILED",
            "Could not send the verification code.",
          );
        }

        return res.status(403).json({
          code: "EMAIL_NOT_VERIFIED",
          message: "Verify your email to continue.",
          email,
          previewUrl: sent.previewUrl,
        });
      } catch (lookupError) {
        if (readErrorCode(lookupError) === "SCHEMA_MISSING") {
          return sendError(
            res,
            503,
            "SCHEMA_MISSING",
            "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
          );
        }

        return sendError(res, 500, "AUTH_FAILED", "Could not load the account.");
      }
    }

    return sendError(res, 401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  if (!isEmailConfirmed(data.user)) {
    const sent = await issueVerificationCode({
      email,
      password,
      mode: "confirm",
      userId: data.user.id,
    });
    if (sent.status === "failed") {
      return sendError(
        res,
        502,
        "EMAIL_SEND_FAILED",
        "Could not send the verification code.",
      );
    }

    return res.status(403).json({
      code: "EMAIL_NOT_VERIFIED",
      message: "Verify your email to continue.",
      email,
      previewUrl: sent.previewUrl,
    });
  }

  try {
    const profile = await ensureProfile(data.user);
    setSessionCookies(res, data.session);
    return res.json({ user: await publicProfile(profile, true) });
  } catch (profileError) {
    if (readErrorCode(profileError) === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }

    return sendError(res, 500, "AUTH_FAILED", "Could not load the account.");
  }
}

export async function verifyEmail(req: Request, res: Response) {
  const email = readString(req.body?.email).toLowerCase();
  const code = readString(req.body?.code).replace(/\s+/g, "");

  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    return sendError(res, 400, "VALIDATION", "Enter the 6-digit code sent to your email.");
  }

  if ((await verifyPendingCode(email, code)) !== "ok") {
    return sendError(res, 400, "INVALID_CODE", "That code is invalid or expired.");
  }

  const pending = await getPending(email);
  const password = await readPendingPassword(email);
  if (!pending || !password || pending.mode === "reset") {
    return sendError(res, 400, "INVALID_CODE", "That code is invalid or expired.");
  }

  try {
    if (pending.mode === "confirm" && pending.userId) {
      await confirmEmail(pending.userId);
    } else {
      const existing = await findAuthUserByEmail(email);
      if (existing && isEmailConfirmed(existing)) {
        await deletePending(email);
        return sendError(res, 409, "EMAIL_TAKEN", "This email is already registered.");
      }

      if (existing && !isEmailConfirmed(existing)) {
        await deleteUnconfirmedUser(existing.id);
      }

      const admin = getAdminClient();
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (createError || !created.user) {
        const taken = /already|registered|exists/i.test(createError?.message ?? "");
        return sendError(
          res,
          taken ? 409 : 400,
          taken ? "EMAIL_TAKEN" : "REGISTER_FAILED",
          taken ? "This email is already registered." : "Could not create the account.",
        );
      }

      await ensureProfile(created.user);
    }

    const user = await openSession(res, email, password);
    if (!user) {
      return sendError(res, 500, "AUTH_FAILED", "Could not open the account.");
    }

    await deletePending(email);
    return res.json({ user });
  } catch (profileError) {
    if (readErrorCode(profileError) === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }

    return sendError(res, 500, "AUTH_FAILED", "Could not verify the email.");
  }
}

export async function resendVerification(req: Request, res: Response) {
  const email = readString(req.body?.email).toLowerCase();

  if (!isValidEmail(email)) {
    return sendError(res, 400, "VALIDATION", "Enter a valid email.");
  }

  const sent = await resendPendingCode(email);
  if (sent.status === "missing") {
    return sendError(res, 400, "VALIDATION", "Start registration again to get a new code.");
  }

  if (sent.status === "failed") {
    return sendError(res, 502, "EMAIL_SEND_FAILED", "Could not send the verification code.");
  }

  return res.json({
    ok: true,
    cooldown: sent.status === "cooldown",
    previewUrl: sent.previewUrl,
  });
}

export async function forgotPassword(req: Request, res: Response) {
  const email = readString(req.body?.email).toLowerCase();

  if (!isValidEmail(email)) {
    return sendError(res, 400, "VALIDATION", "Enter a valid email.");
  }

  try {
    const existing = await findAuthUserByEmail(email);
    if (existing && isEmailConfirmed(existing)) {
      const sent = await issuePasswordResetCode(email, existing.id);
      if (sent.status === "failed") {
        return sendError(res, 502, "EMAIL_SEND_FAILED", "Could not send the reset code.");
      }

      return res.json({
        ok: true,
        email,
        previewUrl: sent.previewUrl,
      });
    }

    return res.json({ ok: true, email });
  } catch (error) {
    if (readErrorCode(error) === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }

    return sendError(res, 500, "AUTH_FAILED", "Could not start the password reset.");
  }
}

export async function resetPassword(req: Request, res: Response) {
  const email = readString(req.body?.email).toLowerCase();
  const code = readString(req.body?.code).replace(/\s+/g, "");
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!isValidEmail(email) || !/^\d{6}$/.test(code) || password.length < 8) {
    return sendError(
      res,
      400,
      "VALIDATION",
      "Enter the 6-digit code and a password of at least 8 characters.",
    );
  }

  if ((await verifyPendingCode(email, code)) !== "ok") {
    return sendError(res, 400, "INVALID_CODE", "That code is invalid or expired.");
  }

  const pending = await getPending(email);
  if (!pending || pending.mode !== "reset" || !pending.userId) {
    return sendError(res, 400, "INVALID_CODE", "That code is invalid or expired.");
  }

  try {
    const admin = getAdminClient();
    const { error } = await admin.auth.admin.updateUserById(pending.userId, { password });
    if (error) {
      return sendError(res, 500, "AUTH_FAILED", "Could not save the new password.");
    }

    const user = await openSession(res, email, password);
    if (!user) {
      await deletePending(email);
      return res.json({ ok: true, signedIn: false });
    }

    await deletePending(email);
    return res.json({ user, signedIn: true });
  } catch (error) {
    if (readErrorCode(error) === "SCHEMA_MISSING") {
      return sendError(
        res,
        503,
        "SCHEMA_MISSING",
        "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.",
      );
    }

    return sendError(res, 500, "AUTH_FAILED", "Could not save the new password.");
  }
}

export async function resendPasswordReset(req: Request, res: Response) {
  const email = readString(req.body?.email).toLowerCase();

  if (!isValidEmail(email)) {
    return sendError(res, 400, "VALIDATION", "Enter a valid email.");
  }

  const sent = await resendPasswordResetCode(email);
  if (sent.status === "missing") {
    return res.json({ ok: true, cooldown: false, previewUrl: "" });
  }

  if (sent.status === "failed") {
    return sendError(res, 502, "EMAIL_SEND_FAILED", "Could not send the reset code.");
  }

  return res.json({
    ok: true,
    cooldown: sent.status === "cooldown",
    previewUrl: sent.previewUrl,
  });
}

export function logout(_req: Request, res: Response) {
  clearSessionCookies(res);
  res.json({ ok: true });
}

export async function me(req: Request, res: Response) {
  const profile = requireProfile(req);
  const verified = Boolean(req.user?.email_confirmed_at);
  res.json({ user: await publicProfile(profile, verified) });
}
