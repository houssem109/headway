import { getAdminClient } from "../lib/supabase.js";
import { isSchemaMissing } from "../utils/http.js";
import { readMailPreview, sendConfirmationEmail, sendPasswordResetEmail } from "./mailService.js";
import {
  checkPendingCode,
  createVerificationCode,
  deletePending,
  getPending,
  markPendingSent,
  pendingCooldownActive,
  readPendingPassword,
  savePending,
  type PendingMode,
} from "./pendingRegistration.js";

export async function findAuthUserByEmail(email: string) {
  const admin = getAdminClient();
  const normalized = email.toLowerCase();

  const { data: profile, error } = await admin
    .from("profiles")
    .select("id, email")
    .eq("email", normalized)
    .maybeSingle();

  if (error) {
    const wrapped = new Error("Profile lookup failed.") as Error & { code: string };
    wrapped.code = isSchemaMissing(error) ? "SCHEMA_MISSING" : "PROFILE_LOOKUP_FAILED";
    throw wrapped;
  }

  if (profile?.id) {
    const { data } = await admin.auth.admin.getUserById(profile.id);
    if (data.user) {
      return data.user;
    }
  }

  for (let page = 1; page <= 20; page += 1) {
    const { data, error: listError } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });

    if (listError) {
      return null;
    }

    const match = data.users.find((user) => user.email?.toLowerCase() === normalized);
    if (match) {
      return match;
    }

    if (data.users.length < 200) {
      return null;
    }
  }

  return null;
}

export async function issueVerificationCode(input: {
  email: string;
  password: string;
  mode: PendingMode;
  userId?: string;
}): Promise<{ status: "sent" | "cooldown" | "failed"; previewUrl: string }> {
  if ((await pendingCooldownActive(input.email)) && (await getPending(input.email))) {
    return { status: "cooldown", previewUrl: readMailPreview(input.email) };
  }

  const code = createVerificationCode();
  await savePending({
    email: input.email,
    password: input.password,
    code,
    mode: input.mode,
    ...(input.userId ? { userId: input.userId } : {}),
  });

  const sent = await sendConfirmationEmail(input.email, code);
  if (!sent.sent) {
    await deletePending(input.email);
    return { status: "failed", previewUrl: "" };
  }

  await markPendingSent(input.email);
  return { status: "sent", previewUrl: sent.previewUrl };
}

export async function issuePasswordResetCode(
  email: string,
  userId: string,
): Promise<{ status: "sent" | "cooldown" | "failed"; previewUrl: string }> {
  if ((await pendingCooldownActive(email)) && (await getPending(email))?.mode === "reset") {
    return { status: "cooldown", previewUrl: readMailPreview(email) };
  }

  const code = createVerificationCode();
  await savePending({
    email,
    password: "reset",
    code,
    mode: "reset",
    userId,
  });

  const sent = await sendPasswordResetEmail(email, code);
  if (!sent.sent) {
    await deletePending(email);
    return { status: "failed", previewUrl: "" };
  }

  await markPendingSent(email);
  return { status: "sent", previewUrl: sent.previewUrl };
}

export async function resendPendingCode(
  email: string,
): Promise<{ status: "sent" | "cooldown" | "failed" | "missing"; previewUrl: string }> {
  const pending = await getPending(email);
  if (!pending || pending.mode === "reset") {
    return { status: "missing", previewUrl: "" };
  }

  const password = await readPendingPassword(email);
  if (!password) {
    await deletePending(email);
    return { status: "missing", previewUrl: "" };
  }

  return issueVerificationCode({
    email,
    password,
    mode: pending.mode,
    ...(pending.userId ? { userId: pending.userId } : {}),
  });
}

export async function resendPasswordResetCode(
  email: string,
): Promise<{ status: "sent" | "cooldown" | "failed" | "missing"; previewUrl: string }> {
  const pending = await getPending(email);
  if (!pending || pending.mode !== "reset" || !pending.userId) {
    return { status: "missing", previewUrl: "" };
  }

  return issuePasswordResetCode(email, pending.userId);
}

export async function verifyPendingCode(email: string, code: string) {
  return checkPendingCode(email, code);
}

export async function confirmEmail(userId: string) {
  const admin = getAdminClient();
  await admin.auth.admin.updateUserById(userId, { email_confirm: true });
}

export async function deleteUnconfirmedUser(userId: string) {
  const admin = getAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  return !error;
}
