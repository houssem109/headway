import { getAdminClient } from "../lib/supabase.js";
import type { Profile } from "../types.js";
import { isSchemaMissing } from "../utils/http.js";
import { readString } from "../utils/validate.js";

function asProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const profile = value as Partial<Profile>;
  if (
    typeof profile.id !== "string" ||
    typeof profile.email !== "string" ||
    typeof profile.full_name !== "string" ||
    (profile.role !== "student" && profile.role !== "admin")
  ) {
    return null;
  }

  return {
    id: profile.id,
    email: profile.email,
    full_name: profile.full_name,
    role: profile.role,
    extra:
      profile.extra && typeof profile.extra === "object" && !Array.isArray(profile.extra)
        ? profile.extra
        : {},
  };
}

function wrapLookupError(error: { code?: string; message?: string }) {
  const wrapped = new Error("Profile lookup failed.") as Error & { code: string };
  wrapped.code = isSchemaMissing(error) ? "SCHEMA_MISSING" : "PROFILE_LOOKUP_FAILED";
  return wrapped;
}

export async function loadProfile(userId: string): Promise<Profile | null> {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, email, full_name, role, extra")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw wrapLookupError(error);
  }

  return asProfile(data);
}

export async function ensureProfile(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): Promise<Profile> {
  const existing = await loadProfile(user.id);
  if (existing) {
    return existing;
  }

  const admin = getAdminClient();
  const fullName = readString(user.user_metadata?.full_name);
  const { error: profileError } = await admin.from("profiles").upsert({
    id: user.id,
    email: user.email ?? "",
    full_name: fullName,
    role: "student",
  });

  if (profileError) {
    throw wrapLookupError(profileError);
  }

  await admin.from("student_dossiers").upsert(
    { student_id: user.id },
    { onConflict: "student_id" },
  );

  const created = await loadProfile(user.id);
  if (!created) {
    const wrapped = new Error("Profile lookup failed.") as Error & { code: string };
    wrapped.code = "PROFILE_LOOKUP_FAILED";
    throw wrapped;
  }

  return created;
}
