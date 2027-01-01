import { randomUUID } from "node:crypto";
import { seedSteps } from "./seed.js";
import { isReadableSlug, SEED_STEP_SLUGS, slugifyStep, uniqueStepSlug } from "./slug.js";
import type { ParcoursStore } from "./store.js";
import {
  emptyResult,
  ParcoursError,
  type ProcedureStepRecord,
  type StepFileMeta,
  type StepStatus,
  type StudentStepRecord,
} from "./types.js";
import {
  ALLOWED_STEP_MIME,
  MAX_STEP_FILE_BYTES,
  parseAnswers,
  parseContactEmail,
  parseContactPhone,
  parseStepIdList,
  parseFields,
  parseHelpUrl,
  parseRules,
  readLocalized,
  validateAnswers,
} from "./validation.js";
import { decideSubmission } from "./rules.js";

const EDITABLE: StepStatus[] = ["in_progress", "changes_requested"];

function canChangeStep(step: ProcedureStepRecord, status: StepStatus) {
  if (EDITABLE.includes(status)) return true;
  return step.allowStudentEdit && (status === "completed" || status === "submitted" || status === "blocked");
}

function nowIso() {
  return new Date().toISOString();
}

function publicFile(file: { id: string; studentStepId: string; fieldKey: string; fileName: string; mimeType: string; sizeBytes: number; createdAt: string }): StepFileMeta {
  return {
    id: file.id,
    studentStepId: file.studentStepId,
    fieldKey: file.fieldKey,
    fileName: file.fileName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    createdAt: file.createdAt,
  };
}

export function createParcoursService(store: ParcoursStore) {
  async function publishedSteps() {
    return (await store.listSteps()).filter((step) => step.published);
  }

  async function ensureStudentRows(studentId: string) {
    const steps = await publishedSteps();
    const existing = await store.listStudentSteps(studentId);
    const byStep = new Map(existing.map((row) => [row.stepId, row]));
    let previousComplete = true;

    for (const step of steps) {
      let row = byStep.get(step.id);
      if (!row) {
        row = {
          id: randomUUID(),
          studentId,
          stepId: step.id,
          status: previousComplete ? "in_progress" : "locked",
          answers: {},
          comment: "",
          result: emptyResult(),
          submittedAt: null,
          updatedAt: nowIso(),
        };
        await store.saveStudentStep(row);
        byStep.set(step.id, row);
      } else if (row.status === "locked" && previousComplete) {
        row = { ...row, status: "in_progress", updatedAt: nowIso() };
        await store.saveStudentStep(row);
        byStep.set(step.id, row);
      } else if (row.status !== "locked" && row.status !== "completed" && !previousComplete) {
        // A later step stays closed until the previous published step is completed.
        if (row.status === "in_progress" && Object.keys(row.answers).length === 0) {
          row = { ...row, status: "locked", updatedAt: nowIso() };
          await store.saveStudentStep(row);
          byStep.set(step.id, row);
        }
      }
      previousComplete = previousComplete && row.status === "completed";
    }

    return { steps, rows: byStep };
  }

  async function requireOpenStep(studentId: string, stepId: string) {
    const { steps, rows } = await ensureStudentRows(studentId);
    const step = steps.find((item) => item.id === stepId || item.slug === stepId);
    const row = step ? rows.get(step.id) : undefined;
    if (!step || !row) {
      throw new ParcoursError(404, "NOT_FOUND", "This step does not exist.");
    }
    if (row.status === "locked") {
      throw new ParcoursError(403, "STEP_LOCKED", "Complete the previous step first.");
    }
    return { step, row, steps, rows };
  }

  async function record(input: {
    studentId: string;
    stepId: string;
    actorId: string;
    actorRole: string;
    action: string;
    comment?: string;
  }) {
    await store.addEvent({
      id: randomUUID(),
      studentId: input.studentId,
      stepId: input.stepId,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      comment: input.comment ?? "",
      createdAt: nowIso(),
    });
  }

  function defaultUnlockIds(steps: ProcedureStepRecord[]) {
    return steps.filter((step) => step.published).slice(0, 2).map((step) => step.id);
  }

  async function resolvedNavUnlock(steps?: ProcedureStepRecord[]) {
    const published = (steps ?? (await store.listSteps())).filter((step) => step.published);
    const known = new Set(published.map((step) => step.id));
    const saved = await store.getNavUnlock();
    const fallback = defaultUnlockIds(published);
    const universityStepIds = (saved.configured ? saved.universityStepIds : fallback).filter((id) => known.has(id));
    const anabinStepIds = (saved.configured ? saved.anabinStepIds : fallback).filter((id) => known.has(id));
    return { universityStepIds, anabinStepIds, configured: saved.configured };
  }

  async function unlockFollowing(studentId: string, completedStepId: string) {
    const { steps, rows } = await ensureStudentRows(studentId);
    const index = steps.findIndex((step) => step.id === completedStepId);
    const next = steps[index + 1];
    if (!next) {
      return;
    }
    const row = rows.get(next.id);
    if (row && row.status === "locked") {
      await store.saveStudentStep({ ...row, status: "in_progress", updatedAt: nowIso() });
    }
  }

  return {
    async ensureStepSlugs() {
      const steps = await store.listSteps();
      const taken = new Set(steps.filter((step) => isReadableSlug(step.slug)).map((step) => step.slug));
      for (const step of steps) {
        const preferred = SEED_STEP_SLUGS[step.id] || (isReadableSlug(step.slug) ? step.slug : slugifyStep(step.title.en));
        if (step.slug === preferred && isReadableSlug(step.slug)) {
          continue;
        }
        taken.delete(step.slug);
        const slug = uniqueStepSlug(preferred, taken);
        taken.add(slug);
        await store.saveStep({ ...step, slug, updatedAt: nowIso() });
      }
    },

    async seedIfEmpty() {
      await this.ensureStepSlugs();
      const existing = await store.listSteps();
      if (existing.length > 0) {
        return false;
      }
      for (const step of seedSteps()) {
        await store.saveStep(step);
      }
      await store.setContactEmail("houssembenjaafar98@gmail.com");
      await store.setContactPhone("95398928");
      return true;
    },

    async listStudent(studentId: string) {
      const { steps, rows } = await ensureStudentRows(studentId);
      const contactEmail = await store.getContactEmail();
      const contactPhone = await store.getContactPhone();
      const items = steps.map((step, index) => {
        const row = rows.get(step.id)!;
        return {
          id: step.id,
          slug: step.slug,
          index: index + 1,
          title: step.title,
          description: step.description,
          status: row.status,
          comment: row.comment,
          result: row.result,
          updatedAt: row.updatedAt,
        };
      });
      const current = items.find((item) => item.status !== "completed") ?? items[items.length - 1] ?? null;
      const unlock = await resolvedNavUnlock(steps);
      const completedIds = new Set(items.filter((item) => item.status === "completed").map((item) => item.id));
      return {
        steps: items,
        currentStepId: current?.id ?? null,
        completed: items.filter((item) => item.status === "completed").length,
        total: items.length,
        contactEmail,
        contactPhone,
        showUniversity: unlock.universityStepIds.every((id) => completedIds.has(id)),
        showAnabin: unlock.anabinStepIds.every((id) => completedIds.has(id)),
      };
    },

    async getStudentStep(studentId: string, stepId: string) {
      const { step, row } = await requireOpenStep(studentId, stepId);
      const files = (await store.listFiles(row.id)).map(publicFile);
      const contactEmail = await store.getContactEmail();
      return { step, progress: row, files, contactEmail };
    },

    async submit(studentId: string, stepId: string, rawAnswers: unknown) {
      const { step, row } = await requireOpenStep(studentId, stepId);
      if (!canChangeStep(step, row.status)) {
        throw new ParcoursError(409, "CONFLICT", "This step cannot be submitted right now.");
      }

      const answers = parseAnswers(rawAnswers);
      const institutions = await store.listInstitutions();
      const files = await store.listFiles(row.id);
      const cleaned = validateAnswers(step.fields, answers, {
        institutionIds: new Set(institutions.map((item) => item.id)),
        fileIdsForStep: new Set(files.map((file) => file.id)),
      });
      const contactEmail = await store.getContactEmail();
      const decision = decideSubmission({
        fields: step.fields,
        rules: step.rules,
        requiresVerification: step.requiresVerification,
        answers: cleaned,
        institutions,
        contactEmail,
      });

      const status: StepStatus =
        decision.outcome === "block" ? "blocked" : decision.outcome === "verify" ? "submitted" : "completed";
      const saved: StudentStepRecord = {
        ...row,
        status,
        answers: cleaned,
        comment: "",
        result: decision.result,
        submittedAt: nowIso(),
        updatedAt: nowIso(),
      };
      await store.saveStudentStep(saved);
      try {
        await record({
          studentId,
          stepId: step.id,
          actorId: studentId,
          actorRole: "student",
          action: row.status === "changes_requested" || row.status === "completed" ? "resubmitted" : "submitted",
        });
        if (status === "blocked") {
          await record({ studentId, stepId: step.id, actorId: studentId, actorRole: "system", action: "blocked", comment: decision.result.message.en });
        }
        if (status === "completed") {
          await record({ studentId, stepId: step.id, actorId: studentId, actorRole: "system", action: "completed" });
        }
      } catch (error) {
        console.log("The step was saved, but the follow-up update failed.", error instanceof Error ? error.message : error);
      }
      if (status === "completed") {
        await unlockFollowing(studentId, step.id);
      }
      return { step, progress: saved, files: files.map(publicFile), contactEmail };
    },

    async upload(studentId: string, stepId: string, fieldKey: string, file: { originalname: string; mimetype: string; size: number; buffer: Buffer }) {
      const { step, row } = await requireOpenStep(studentId, stepId);
      if (!canChangeStep(step, row.status)) {
        throw new ParcoursError(409, "CONFLICT", "This step cannot be changed right now.");
      }
      const field = step.fields.find((item) => item.key === fieldKey && item.type === "file");
      if (!field) {
        throw new ParcoursError(400, "VALIDATION", "This field does not accept files.");
      }
      if (!ALLOWED_STEP_MIME.has(file.mimetype) || file.size <= 0 || file.size > MAX_STEP_FILE_BYTES) {
        throw new ParcoursError(400, "VALIDATION", "Upload a PDF or image of 10 MB or smaller.");
      }
      const saved = {
        id: randomUUID(),
        studentId,
        studentStepId: row.id,
        fieldKey,
        fileName: file.originalname.replace(/\\/g, "/").split("/").pop()?.slice(0, 180) || "upload",
        mimeType: file.mimetype,
        sizeBytes: file.size,
        contentBase64: file.buffer.toString("base64"),
        createdAt: nowIso(),
      };
      await store.saveFile(saved);
      return publicFile(saved);
    },

    async studentFile(studentId: string, fileId: string) {
      const file = await store.getFile(fileId);
      if (!file || file.studentId !== studentId) {
        throw new ParcoursError(404, "NOT_FOUND", "This file does not exist.");
      }
      return file;
    },

    async adminFile(fileId: string) {
      const file = await store.getFile(fileId);
      if (!file) {
        throw new ParcoursError(404, "NOT_FOUND", "This file does not exist.");
      }
      return file;
    },

    listInstitutions() {
      return store.listInstitutions();
    },

    async adminSteps() {
      const steps = await store.listSteps();
      const unlock = await resolvedNavUnlock(steps);
      return {
        steps,
        contactEmail: await store.getContactEmail(),
        contactPhone: await store.getContactPhone(),
        universityUnlockStepIds: unlock.universityStepIds,
        anabinUnlockStepIds: unlock.anabinStepIds,
      };
    },

    async saveSettings(body: { contactEmail?: unknown; contactPhone?: unknown; universityUnlockStepIds?: unknown; anabinUnlockStepIds?: unknown }) {
      const contactEmail = parseContactEmail(body.contactEmail);
      const contactPhone = parseContactPhone(body.contactPhone);
      await store.setContactEmail(contactEmail);
      await store.setContactPhone(contactPhone);
      if (body.universityUnlockStepIds !== undefined || body.anabinUnlockStepIds !== undefined) {
        const steps = await store.listSteps();
        const known = new Set(steps.map((step) => step.id));
        const universityStepIds = parseStepIdList(body.universityUnlockStepIds).filter((id) => known.has(id));
        const anabinStepIds = parseStepIdList(body.anabinUnlockStepIds).filter((id) => known.has(id));
        await store.setNavUnlock({ universityStepIds, anabinStepIds });
      }
      const unlock = await resolvedNavUnlock();
      return {
        contactEmail,
        contactPhone,
        universityUnlockStepIds: unlock.universityStepIds,
        anabinUnlockStepIds: unlock.anabinStepIds,
      };
    },

    async createStep(body: unknown) {
      const input = readStepInput(body, false);
      const steps = await store.listSteps();
      const step: ProcedureStepRecord = {
        id: randomUUID(),
        slug: uniqueStepSlug(slugifyStep(input.title.en), new Set(steps.map((item) => item.slug))),
        ...input,
        sortOrder: steps.length + 1,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      await store.saveStep(step);
      return step;
    },

    async updateStep(id: string, body: unknown) {
      const current = await store.getStep(id);
      if (!current) {
        throw new ParcoursError(404, "NOT_FOUND", "This step does not exist.");
      }
      const input = readStepInput(body, true);
      const step: ProcedureStepRecord = { ...current, ...input, updatedAt: nowIso() };
      await store.saveStep(step);
      return step;
    },

    async deleteStep(id: string) {
      const current = await store.getStep(id);
      if (!current) {
        throw new ParcoursError(404, "NOT_FOUND", "This step does not exist.");
      }
      await store.deleteStep(id);
      const remaining = await store.listSteps();
      for (const [index, step] of remaining.entries()) {
        if (step.sortOrder !== index + 1) {
          await store.saveStep({ ...step, sortOrder: index + 1, updatedAt: nowIso() });
        }
      }
      return { ok: true };
    },

    async moveStep(id: string, direction: unknown) {
      if (direction !== -1 && direction !== 1) {
        throw new ParcoursError(400, "VALIDATION", "Move the step up or down.");
      }
      const steps = await store.listSteps();
      const index = steps.findIndex((step) => step.id === id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= steps.length) {
        throw new ParcoursError(400, "VALIDATION", "This step cannot move further.");
      }
      const current = steps[index]!;
      const swap = steps[nextIndex]!;
      await store.saveStep({ ...current, sortOrder: swap.sortOrder, updatedAt: nowIso() });
      await store.saveStep({ ...swap, sortOrder: current.sortOrder, updatedAt: nowIso() });
      return { steps: await store.listSteps() };
    },

    async queue(filters: { q?: string; stepId?: string }) {
      const [rows, steps, students] = await Promise.all([
        store.listSubmitted(),
        store.listSteps(),
        store.listStudents(),
      ]);
      const stepById = new Map(steps.map((step) => [step.id, step]));
      const studentById = new Map(students.map((student) => [student.id, student]));
      const q = (filters.q ?? "").trim().toLowerCase();
      return rows
        .filter((row) => !filters.stepId || row.stepId === filters.stepId)
        .map((row) => {
          const student = studentById.get(row.studentId);
          const step = stepById.get(row.stepId);
          return {
            studentId: row.studentId,
            stepId: row.stepId,
            studentName: student?.fullName || "",
            studentEmail: student?.email || "",
            stepTitle: step?.title ?? { en: "", fr: "", ar: "" },
            submittedAt: row.submittedAt,
          };
        })
        .filter((row) => {
          if (!q) return true;
          return `${row.studentName} ${row.studentEmail} ${row.stepTitle.en} ${row.stepTitle.fr}`.toLowerCase().includes(q);
        });
    },

    async submission(studentId: string, stepId: string) {
      const step = await store.getStep(stepId);
      const row = await store.getStudentStep(studentId, stepId);
      if (!step || !row) {
        throw new ParcoursError(404, "NOT_FOUND", "This submission does not exist.");
      }
      const students = await store.listStudents();
      const student = students.find((item) => item.id === studentId);
      return {
        student: student ?? { id: studentId, email: "", fullName: "" },
        step,
        progress: row,
        files: (await store.listFiles(row.id)).map(publicFile),
        events: (await store.listEvents(studentId)).filter((event) => event.stepId === stepId),
        contactEmail: await store.getContactEmail(),
      };
    },

    async verify(adminId: string, studentId: string, stepId: string) {
      const row = await store.getStudentStep(studentId, stepId);
      if (!row || row.status !== "submitted") {
        throw new ParcoursError(409, "CONFLICT", "This submission is not waiting for verification.");
      }
      await store.saveStudentStep({ ...row, status: "completed", comment: "", updatedAt: nowIso() });
      await record({ studentId, stepId, actorId: adminId, actorRole: "admin", action: "verified" });
      await unlockFollowing(studentId, stepId);
      return this.submission(studentId, stepId);
    },

    async requestChanges(adminId: string, studentId: string, stepId: string, comment: unknown) {
      const note = typeof comment === "string" ? comment.trim() : "";
      if (!note || note.length > 2000) {
        throw new ParcoursError(400, "VALIDATION", "Write a comment for the student.");
      }
      const row = await store.getStudentStep(studentId, stepId);
      if (!row || row.status !== "submitted") {
        throw new ParcoursError(409, "CONFLICT", "This submission is not waiting for verification.");
      }
      await store.saveStudentStep({ ...row, status: "changes_requested", comment: note, updatedAt: nowIso() });
      await record({ studentId, stepId, actorId: adminId, actorRole: "admin", action: "changes_requested", comment: note });
      return this.submission(studentId, stepId);
    },

    async progress(filters: { q?: string; status?: string; stepId?: string }) {
      const [students, steps, rows] = await Promise.all([
        store.listStudents(),
        publishedSteps(),
        store.listAllStudentSteps(),
      ]);
      const q = (filters.q ?? "").trim().toLowerCase();
      const items = [];
      for (const student of students) {
        await ensureStudentRows(student.id);
        const latest = await store.listStudentSteps(student.id);
        const byStep = new Map(latest.map((row) => [row.stepId, row]));
        const current = steps.find((step) => byStep.get(step.id)?.status !== "completed") ?? steps[steps.length - 1];
        const currentRow = current ? byStep.get(current.id) : undefined;
        const item = {
          id: student.id,
          email: student.email,
          fullName: student.fullName,
          currentStepId: current?.id ?? null,
          currentStepTitle: current?.title ?? { en: "", fr: "", ar: "" },
          status: currentRow?.status ?? "locked",
          updatedAt: currentRow?.updatedAt ?? null,
          completed: steps.filter((step) => byStep.get(step.id)?.status === "completed").length,
          total: steps.length,
        };
        if (filters.status && item.status !== filters.status) continue;
        if (filters.stepId && item.currentStepId !== filters.stepId) continue;
        if (q && !`${item.fullName} ${item.email}`.toLowerCase().includes(q)) continue;
        items.push(item);
      }
      void rows;
      return items;
    },

    async studentDetail(studentId: string) {
      const students = await store.listStudents();
      const student = students.find((item) => item.id === studentId);
      if (!student) {
        throw new ParcoursError(404, "NOT_FOUND", "This student does not exist.");
      }
      const { steps, rows } = await ensureStudentRows(studentId);
      const detail = [];
      for (const step of steps) {
        const row = rows.get(step.id)!;
        detail.push({
          step,
          progress: row,
          files: (await store.listFiles(row.id)).map(publicFile),
        });
      }
      return {
        student,
        steps: detail,
        events: await store.listEvents(studentId),
        contactEmail: await store.getContactEmail(),
      };
    },

    async manual(adminId: string, studentId: string, stepId: string, action: "unlock" | "complete", note: unknown) {
      const comment = typeof note === "string" ? note.trim() : "";
      if (!comment || comment.length > 2000) {
        throw new ParcoursError(400, "VALIDATION", "Write a note for this manual action.");
      }
      await ensureStudentRows(studentId);
      const step = await store.getStep(stepId);
      const row = await store.getStudentStep(studentId, stepId);
      if (!step || !row) {
        throw new ParcoursError(404, "NOT_FOUND", "This step does not exist.");
      }
      if (action === "unlock") {
        await store.saveStudentStep({
          ...row,
          status: "in_progress",
          comment,
          updatedAt: nowIso(),
        });
        await record({ studentId, stepId, actorId: adminId, actorRole: "admin", action: "unlocked", comment });
      } else {
        await store.saveStudentStep({
          ...row,
          status: "completed",
          comment,
          updatedAt: nowIso(),
        });
        await record({ studentId, stepId, actorId: adminId, actorRole: "admin", action: "completed_manually", comment });
        await unlockFollowing(studentId, stepId);
      }
      return this.studentDetail(studentId);
    },
  };
}

function readStepInput(body: unknown, partial: boolean) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ParcoursError(400, "VALIDATION", "Send the step.");
  }
  const input = body as Record<string, unknown>;
  const title = readLocalized(input.title, 160);
  const description = readLocalized(input.description, 800, false);
  if (!title || !description) {
    throw new ParcoursError(400, "VALIDATION", "Fill the title in English, French, and Arabic.");
  }
  if (!partial && typeof input.requiresVerification !== "boolean") {
    throw new ParcoursError(400, "VALIDATION", "Choose whether this step needs verification.");
  }
  const fields = parseFields(input.fields ?? []);
  const rules = parseRules(input.rules ?? [], fields);
  return {
    title,
    description,
    helpUrl: parseHelpUrl(input.helpUrl),
    requiresVerification: input.requiresVerification === true,
    allowStudentEdit: input.allowStudentEdit !== false,
    published: input.published === true,
    fields,
    rules,
  };
}
