import type { Request, Response } from "express";
import { getAdminClient } from "../lib/supabase.js";
import { sendError } from "../utils/http.js";

export async function getOverview(_req: Request, res: Response) {
  const admin = getAdminClient();
  const [
    { data: profiles, error: profileError },
    { data: dossiers, error: dossierError },
  ] = await Promise.all([
    admin.from("profiles").select("id, email, full_name, role, created_at"),
    admin.from("student_dossiers").select("student_id, status, progress, updated_at"),
  ]);

  if (profileError || dossierError) {
    return sendError(res, 500, "ADMIN_FAILED", "Could not load the admin overview.");
  }

  const dossierByStudent = new Map(
    (dossiers ?? []).map((dossier) => [dossier.student_id as string, dossier]),
  );

  const students = (profiles ?? [])
    .filter((profile) => profile.role === "student")
    .map((profile) => ({
      id: profile.id as string,
      email: profile.email as string,
      fullName: profile.full_name as string,
      createdAt: profile.created_at as string,
      status: (dossierByStudent.get(profile.id as string)?.status as string) || "draft",
      progress: Number(dossierByStudent.get(profile.id as string)?.progress ?? 0),
      updatedAt:
        (dossierByStudent.get(profile.id as string)?.updated_at as string) ||
        (profile.created_at as string),
    }));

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
