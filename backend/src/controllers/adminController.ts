import type { Request, Response } from "express";
import { getAdminClient } from "../lib/supabase.js";
import { loadCatalog } from "../services/formService.js";
import { readStoredAnswers, stepProgress } from "../utils/forms.js";
import { sendError } from "../utils/http.js";

export async function getOverview(_req: Request, res: Response) {
  const admin = getAdminClient();
  const [
    { data: profiles, error: profileError },
    { data: dossiers, error: dossierError },
  ] = await Promise.all([
    admin.from("profiles").select("id, email, full_name, role, extra, created_at"),
    admin.from("student_dossiers").select("student_id, status, progress, updated_at"),
  ]);

  if (profileError || dossierError) {
    return sendError(res, 500, "ADMIN_FAILED", "Could not load the admin overview.");
  }

  const dossierByStudent = new Map(
    (dossiers ?? []).map((dossier) => [dossier.student_id as string, dossier]),
  );
  const catalog = await loadCatalog().catch(() => null);

  const students = (profiles ?? [])
    .filter((profile) => profile.role === "student")
    .map((profile) => {
      const extra =
        profile.extra && typeof profile.extra === "object" && !Array.isArray(profile.extra)
          ? (profile.extra as Record<string, unknown>)
          : {};
      const progress = catalog
        ? stepProgress(catalog.steps, readStoredAnswers(extra))
        : Number(dossierByStudent.get(profile.id as string)?.progress ?? 0);

      return {
        id: profile.id as string,
        email: profile.email as string,
        fullName: profile.full_name as string,
        createdAt: profile.created_at as string,
        status: progress === 100 ? "ready" : "draft",
        progress,
        updatedAt:
          (dossierByStudent.get(profile.id as string)?.updated_at as string) ||
          (profile.created_at as string),
      };
    });

  return res.json({
    stats: {
      students: students.length,
      admins: (profiles ?? []).filter((profile) => profile.role === "admin").length,
      inProgress: students.filter((student) => student.progress < 100).length,
      ready: students.filter((student) => student.progress === 100).length,
    },
    students,
  });
}
