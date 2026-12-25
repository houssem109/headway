import type { Request, Response } from "express";
import { getAdminClient } from "../lib/supabase.js";
import { requireProfile } from "../middleware/requireAuth.js";
import { loadCatalog, saveCatalog } from "../services/formService.js";
import { loadProfile } from "../services/profileService.js";
import { publicProfile, sendError } from "../utils/http.js";
import {
  isFormComplete,
  profileValuesFromExtra,
  readFormDefinition,
  readFormValues,
  readSteps,
  parseFileIds,
  readStoredAnswers,
  stepProgress,
} from "../utils/forms.js";
import { getStudentFile, listStudentFiles } from "../services/fileService.js";

export async function getAdminForms(_req: Request, res: Response) {
  try {
    const catalog = await loadCatalog();
    return res.json(catalog);
  } catch {
    return sendError(res, 500, "FORM_FAILED", "Could not load the forms.");
  }
}

export async function saveProfileForm(req: Request, res: Response) {
  const profile = readFormDefinition(req.body, "profile");
  if (!profile) {
    return sendError(res, 400, "VALIDATION", "Send a complete profile form in English, French, and Arabic.");
  }

  try {
    const catalog = await loadCatalog();
    const saved = await saveCatalog({ ...catalog, profile });
    return res.json(saved);
  } catch {
    return sendError(res, 500, "FORM_FAILED", "Could not save the profile form.");
  }
}

export async function saveSteps(req: Request, res: Response) {
  const steps = readSteps(req.body?.steps);
  if (!steps) {
    return sendError(res, 400, "VALIDATION", "Send the student steps in English, French, and Arabic.");
  }

  try {
    const catalog = await loadCatalog();
    const saved = await saveCatalog({ ...catalog, steps });
    return res.json(saved);
  } catch {
    return sendError(res, 500, "FORM_FAILED", "Could not save the student steps.");
  }
}

export async function getStudentForms(req: Request, res: Response) {
  const profile = requireProfile(req);

  try {
    const catalog = await loadCatalog();
    const answers = readStoredAnswers(profile.extra);

    const steps = catalog.steps.map((step, index) => {
      const complete = isFormComplete(step, answers[step.id]);
      return {
        id: step.id,
        index: index + 1,
        title: step.title,
        complete,
        unlocked: true,
      };
    });

    return res.json({
      steps,
      progress: stepProgress(catalog.steps, answers),
    });
  } catch {
    return sendError(res, 500, "FORM_FAILED", "Could not load the student steps.");
  }
}

export async function getStudentStep(req: Request, res: Response) {
  const profile = requireProfile(req);
  const formId = String(req.params.id || "");

  try {
    const catalog = await loadCatalog();
    const index = catalog.steps.findIndex((step) => step.id === formId);
    if (index < 0) {
      return sendError(res, 404, "VALIDATION", "This step does not exist.");
    }

    const answers = readStoredAnswers(profile.extra);
    const form = catalog.steps[index];
    if (!form) {
      return sendError(res, 404, "VALIDATION", "This step does not exist.");
    }
    const values = answers[form.id] ?? {};
    const fileIds = form.fields
      .filter((field) => field.type === "file")
      .flatMap((field) => parseFileIds(values[field.key]));
    const files = await listStudentFiles(profile.id, fileIds);
    return res.json({
      form,
      values,
      files,
      index: index + 1,
      total: catalog.steps.length,
      previousId: catalog.steps[index - 1]?.id ?? null,
      nextId: catalog.steps[index + 1]?.id ?? null,
      complete: isFormComplete(form, answers[form.id]),
    });
  } catch {
    return sendError(res, 500, "FORM_FAILED", "Could not load this step.");
  }
}

export async function saveStudentStep(req: Request, res: Response) {
  const profile = requireProfile(req);
  const formId = String(req.params.id || "");

  try {
    const catalog = await loadCatalog();
    const index = catalog.steps.findIndex((step) => step.id === formId);
    if (index < 0) {
      return sendError(res, 404, "VALIDATION", "This step does not exist.");
    }

    const answers = readStoredAnswers(profile.extra);
    const form = catalog.steps[index];
    if (!form) {
      return sendError(res, 404, "VALIDATION", "This step does not exist.");
    }
    const values = readFormValues(form, req.body?.values, false);
    if (!values) {
      return sendError(res, 400, "VALIDATION", "Check the answers for this step.");
    }

    for (const field of form.fields) {
      if (field.type !== "file" || !values[field.key]) {
        continue;
      }
      for (const fileId of parseFileIds(values[field.key])) {
        const stored = await getStudentFile(profile.id, fileId);
        if (!stored || stored.form_id !== form.id || stored.field_key !== field.key) {
          return sendError(res, 400, "VALIDATION", "Upload the file again before saving.");
        }
      }
    }

    const nextAnswers = {
      ...answers,
      [form.id]: { ...values, _saved: "true" },
    };
    const extra = {
      ...(profile.extra ?? {}),
      formAnswers: nextAnswers,
    };

    const admin = getAdminClient();
    const { error } = await admin.from("profiles").update({ extra }).eq("id", profile.id);
    if (error) {
      return sendError(res, 500, "FORM_FAILED", "Could not save this step.");
    }

    const progress = stepProgress(catalog.steps, nextAnswers);
    await admin
      .from("student_dossiers")
      .upsert(
        {
          student_id: profile.id,
          progress,
          status: progress === 100 ? "ready" : "draft",
        },
        { onConflict: "student_id" },
      );

    return res.json({
      values: nextAnswers[form.id],
      complete: isFormComplete(form, nextAnswers[form.id]),
      progress,
      nextId: catalog.steps[index + 1]?.id ?? null,
    });
  } catch {
    return sendError(res, 500, "FORM_FAILED", "Could not save this step.");
  }
}

export async function getProfileForm(req: Request, res: Response) {
  const profile = requireProfile(req);

  try {
    const catalog = await loadCatalog();
    const values = profileValuesFromExtra(catalog.profile, profile.extra, true);
    const fileIds = catalog.profile.fields
      .filter((field) => field.type === "file")
      .flatMap((field) => parseFileIds(values[field.key]));
    const files = await listStudentFiles(profile.id, fileIds);
    return res.json({ form: catalog.profile, files });
  } catch {
    return sendError(res, 500, "FORM_FAILED", "Could not load the profile form.");
  }
}

export async function saveDynamicProfile(req: Request, res: Response) {
  const profile = requireProfile(req);

  try {
    const catalog = await loadCatalog();
    const values = readFormValues(catalog.profile, req.body, true);
    if (!values) {
      return sendError(res, 400, "VALIDATION", "Complete every profile field.");
    }

    for (const field of catalog.profile.fields) {
      if (field.type !== "file" || !values[field.key]) {
        continue;
      }
      for (const fileId of parseFileIds(values[field.key])) {
        const stored = await getStudentFile(profile.id, fileId);
        if (!stored || stored.form_id !== "profile" || stored.field_key !== field.key) {
          return sendError(res, 400, "VALIDATION", "Upload the file again before saving.");
        }
      }
    }

    const extra = {
      ...(profile.extra ?? {}),
      ...values,
    };
    const firstName = values.firstName || "";
    const lastName = values.lastName || "";
    const fullName = `${firstName} ${lastName}`.trim() || profile.full_name;

    const admin = getAdminClient();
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

    return res.json({
      user: await publicProfile(updated, true),
      values: profileValuesFromExtra(catalog.profile, updated.extra, true),
    });
  } catch {
    return sendError(res, 500, "PROFILE_FAILED", "Could not save the profile.");
  }
}
