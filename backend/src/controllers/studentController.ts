import type { Request, Response } from "express";
import { getAdminClient } from "../lib/supabase.js";
import { requireProfile } from "../middleware/requireAuth.js";
import { loadProfile } from "../services/profileService.js";
import type { StudentDossier } from "../types.js";
import { publicProfile, sendError } from "../utils/http.js";
import { readStudentProfile } from "../utils/profile.js";
import {
  computeProgress,
  isSectionId,
  SECTION_COLUMNS,
} from "../utils/progress.js";
import { readSectionData, readString } from "../utils/validate.js";

export async function updateProfile(req: Request, res: Response) {
  const profile = requireProfile(req);
  const input = readStudentProfile(req.body);

  if (!input) {
    return sendError(res, 400, "VALIDATION", "Complete every profile field.");
  }

  const admin = getAdminClient();
  const extra = {
    ...(profile.extra ?? {}),
    ...input,
  };
  const fullName = `${input.firstName} ${input.lastName}`.trim();
  const { error } = await admin
    .from("profiles")
    .update({ full_name: fullName, extra })
    .eq("id", profile.id);

  if (error) {
    return sendError(res, 500, "PROFILE_FAILED", "Could not save the profile.");
  }

  const updated = await loadProfile(profile.id);
  if (!updated) {
    return sendError(res, 500, "PROFILE_FAILED", "Could not save the profile.");
  }

  return res.json({ user: publicProfile(updated, true) });
}

export async function getDossier(req: Request, res: Response) {
  const profile = requireProfile(req);
  const admin = getAdminClient();
  const { data, error } = await admin
    .from("student_dossiers")
    .select("*")
    .eq("student_id", profile.id)
    .maybeSingle();

  if (error) {
    return sendError(res, 500, "DOSSIER_FAILED", "Could not load the student file.");
  }

  if (!data) {
    const { data: created, error: createError } = await admin
      .from("student_dossiers")
      .insert({ student_id: profile.id })
      .select("*")
      .single();

    if (createError || !created) {
      return sendError(res, 500, "DOSSIER_FAILED", "Could not create the student file.");
    }

    return res.json({ dossier: created, progress: created.progress });
  }

  return res.json({ dossier: data, progress: data.progress });
}

export async function updateDossier(req: Request, res: Response) {
  const profile = requireProfile(req);
  const section = readString(req.body?.section);
  const payload = readSectionData(req.body?.data);

  if (!isSectionId(section) || !payload) {
    return sendError(res, 400, "VALIDATION", "Send a valid section and data object.");
  }

  const column = SECTION_COLUMNS[section];
  const admin = getAdminClient();
  const { data: current, error: loadError } = await admin
    .from("student_dossiers")
    .select("*")
    .eq("student_id", profile.id)
    .maybeSingle();

  if (loadError) {
    return sendError(res, 500, "DOSSIER_FAILED", "Could not load the student file.");
  }

  const currentDossier = (current ?? { student_id: profile.id }) as Partial<StudentDossier>;
  const nextSection = {
    ...(currentDossier[column] ?? {}),
    ...payload,
  };
  const progress = computeProgress({
    ...currentDossier,
    [column]: nextSection,
  });

  const { data, error } = await admin
    .from("student_dossiers")
    .upsert(
      {
        student_id: profile.id,
        [column]: nextSection,
        progress,
        status: progress === 100 ? "ready" : "draft",
      },
      { onConflict: "student_id" },
    )
    .select("*")
    .single();

  if (error || !data) {
    return sendError(res, 500, "DOSSIER_FAILED", "Could not save the student file.");
  }

  if (section === "profile") {
    const fullName = [payload.firstName, payload.lastName].filter(Boolean).join(" ").trim();
    if (fullName) {
      await admin.from("profiles").update({ full_name: fullName }).eq("id", profile.id);
    }
  }

  return res.json({ dossier: data, progress: data.progress });
}
