import { randomUUID } from "node:crypto";
import { SEED_STEP_IDS, seedProfileStep, seedRoadmapSteps, seedSteps } from "./seed.js";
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

  function trackOf(step: ProcedureStepRecord) {
    return step.track === "roadmap" ? "roadmap" : "verification";
  }

  function isProfileStep(step: { id: string; slug: string }) {
    return step.slug === "profile" || step.id === SEED_STEP_IDS.profile;
  }

  async function syncTrack(studentId: string, steps: ProcedureStepRecord[], byStep: Map<string, StudentStepRecord>, startOpen: boolean) {
    let previousComplete = startOpen;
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
      } else if (!previousComplete && row.status !== "locked" && row.status !== "completed") {
        if (row.status === "in_progress" && Object.keys(row.answers).length === 0) {
          row = { ...row, status: "locked", updatedAt: nowIso() };
          await store.saveStudentStep(row);
          byStep.set(step.id, row);
        }
      } else if (!previousComplete && row.status !== "completed") {
        row = { ...row, status: "locked", updatedAt: nowIso() };
        await store.saveStudentStep(row);
        byStep.set(step.id, row);
      }
      previousComplete = previousComplete && row.status === "completed";
    }
  }

  async function roadmapOpen(steps: ProcedureStepRecord[], rows: Map<string, StudentStepRecord>) {
    const profileDone = steps.filter(isProfileStep).every((step) => rows.get(step.id)?.status === "completed");
    const unlock = await resolvedNavUnlock(steps);
    return profileDone && unlock.roadmapStepIds.every((id) => rows.get(id)?.status === "completed");
  }

  async function ensureStudentRows(studentId: string) {
    const steps = await publishedSteps();
    const existing = await store.listStudentSteps(studentId);
    const byStep = new Map(existing.map((row) => [row.stepId, row]));
    const profile = steps.filter(isProfileStep);
    const verification = steps.filter((step) => trackOf(step) === "verification" && !isProfileStep(step));
    const roadmap = steps.filter((step) => trackOf(step) === "roadmap");
    await syncTrack(studentId, profile, byStep, true);
    await syncTrack(studentId, verification, byStep, true);
    const open = await roadmapOpen(steps, byStep);
    await syncTrack(studentId, roadmap, byStep, open);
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
      throw new ParcoursError(
        403,
        "STEP_LOCKED",
        trackOf(step) === "roadmap" ? "Complete your profile and verification first." : "Complete the previous step first.",
      );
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
    return steps
      .filter((step) => step.published && trackOf(step) === "verification" && !isProfileStep(step))
      .slice(0, 2)
      .map((step) => step.id);
  }

  function defaultRoadmapUnlockIds(steps: ProcedureStepRecord[]) {
    return steps.filter((step) => step.published && trackOf(step) === "verification" && !isProfileStep(step)).map((step) => step.id);
  }

  async function resolvedNavUnlock(steps?: ProcedureStepRecord[]) {
    const published = (steps ?? (await store.listSteps())).filter((step) => step.published);
    const verificationIds = new Set(
      published.filter((step) => trackOf(step) === "verification" && !isProfileStep(step)).map((step) => step.id),
    );
    const saved = await store.getNavUnlock();
    const fallback = defaultUnlockIds(published);
    const universityStepIds = (saved.configured ? saved.universityStepIds : fallback).filter((id) => verificationIds.has(id));
    const anabinStepIds = (saved.configured ? saved.anabinStepIds : fallback).filter((id) => verificationIds.has(id));
    const roadmapStepIds = (saved.roadmapConfigured ? saved.roadmapStepIds : defaultRoadmapUnlockIds(published)).filter((id) =>
      verificationIds.has(id),
    );
    return { universityStepIds, anabinStepIds, roadmapStepIds, configured: saved.configured };
  }

  async function unlockFollowing(studentId: string, _completedStepId: string) {
    await ensureStudentRows(studentId);
  }

  return {
    async ensureProfileStep() {
      const steps = await store.listSteps();
      if (steps.some((step) => step.id === seedProfileStep().id || step.slug === "profile")) {
        return false;
      }
      const taken = new Set(steps.map((step) => step.slug));
      const step = seedProfileStep();
      const slug = uniqueStepSlug(step.slug, taken);
      await store.saveStep({ ...step, slug });
      return true;
    },

    async alignProfileAndFinancing() {
      const steps = await store.listSteps();
      const profile = steps.find((step) => step.id === seedProfileStep().id || step.slug === "profile");
      if (profile) {
        const certificate = seedProfileStep().fields.find((field) => field.key === "certificates");
        const fields = profile.fields
          .filter((field) => field.key !== "fundingMode" && field.key !== "healthInsurance" && field.key !== "travelInsurance")
          .map((field) => (field.key === "certificates" && certificate ? { ...certificate, id: field.id } : field));
        const changed =
          fields.length !== profile.fields.length ||
          fields.some((field) => {
            const previous = profile.fields.find((item) => item.id === field.id);
            return !previous || previous.type !== field.type || previous.key !== field.key;
          });
        if (changed) {
          await store.saveStep({ ...profile, fields, updatedAt: nowIso() });
        }
      }

      const financing = steps.find((step) => step.id === seedSteps()[2]?.id || step.slug === "financing");
      if (financing) {
        const extras = seedSteps()[2]!.fields.filter(
          (field) => (field.key === "healthInsurance" || field.key === "travelInsurance") && !financing.fields.some((item) => item.key === field.key),
        );
        if (extras.length > 0) {
          await store.saveStep({ ...financing, fields: [...financing.fields, ...extras], updatedAt: nowIso() });
        }
      }
    },

    async ensureRoadmapSteps() {
      const steps = await store.listSteps();
      const wanted = seedRoadmapSteps();
      const hadJourney = steps.some((step) => wanted.some((item) => item.id === step.id));
      const taken = new Set(steps.map((step) => step.slug));
      let changed = false;

      for (const step of wanted) {
        if (steps.some((item) => item.id === step.id)) {
          continue;
        }
        const slug = uniqueStepSlug(step.slug, taken);
        taken.add(slug);
        await store.saveStep({ ...step, slug });
        changed = true;
      }

      if (!hadJourney) {
        for (const oldId of [SEED_STEP_IDS.studyProject, SEED_STEP_IDS.documents]) {
          const old = steps.find((step) => step.id === oldId && trackOf(step) === "roadmap" && step.published);
          if (!old) {
            continue;
          }
          await store.saveStep({ ...old, published: false, updatedAt: nowIso() });
          changed = true;
        }
      }

      return changed;
    },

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
      await store.saveStep(seedProfileStep());
      for (const step of seedRoadmapSteps()) {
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
      const items = steps.map((step) => {
        const row = rows.get(step.id)!;
        const track = trackOf(step);
        const trackSteps = steps.filter((item) =>
          isProfileStep(step) ? isProfileStep(item) : trackOf(item) === track && !isProfileStep(item),
        );
        return {
          id: step.id,
          slug: step.slug,
          index: trackSteps.findIndex((item) => item.id === step.id) + 1,
          track,
          title: step.title,
          description: step.description,
          status: row.status,
          comment: row.comment,
          result: row.result,
          updatedAt: row.updatedAt,
        };
      });
      const profileStep = items.find((item) => isProfileStep(item)) ?? null;
      const verificationSteps = items.filter((item) => item.track === "verification" && !isProfileStep(item));
      const roadmapSteps = items.filter((item) => item.track === "roadmap");
      const unlock = await resolvedNavUnlock(steps);
      const completedIds = new Set(items.filter((item) => item.status === "completed").map((item) => item.id));
      const profileDone = !profileStep || profileStep.status === "completed";
      const showRoadmap = profileDone && unlock.roadmapStepIds.every((id) => completedIds.has(id));
      const visible = [
        ...(profileStep ? [profileStep] : []),
        ...verificationSteps,
        ...(showRoadmap ? roadmapSteps : []),
      ];
      const current = visible.find((item) => item.status !== "completed") ?? visible[visible.length - 1] ?? null;
      return {
        steps: verificationSteps,
        verificationSteps,
        profileStep,
        roadmapSteps,
        currentStepId: current?.id ?? null,
        completed: verificationSteps.filter((item) => item.status === "completed").length,
        total: verificationSteps.length,
        contactEmail,
        contactPhone,
        showUniversity: unlock.universityStepIds.every((id) => completedIds.has(id)),
        showAnabin: unlock.anabinStepIds.every((id) => completedIds.has(id)),
        showRoadmap,
      };
    },

    async getStudentStep(studentId: string, stepId: string) {
      const { step, row } = await requireOpenStep(studentId, stepId);
      const files = (await store.listFiles(row.id)).map(publicFile);
      const contactEmail = await store.getContactEmail();
      const student = (await store.listStudents()).find((item) => item.id === studentId);
      const answers = { ...row.answers };
      for (const field of step.fields) {
        if ((answers[field.key] ?? "").trim() || !field.fillFrom) {
          continue;
        }
        const extra = student?.extra ?? {};
        const fromSettings = field.fillFrom === "email" ? student?.email : extra[field.fillFrom];
        if (typeof fromSettings === "string" && fromSettings.trim()) {
          answers[field.key] = fromSettings.trim();
        } else if (typeof fromSettings === "number" && Number.isFinite(fromSettings)) {
          answers[field.key] = String(fromSettings);
        }
      }
      return { step, progress: { ...row, answers }, files, contactEmail };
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
        roadmapUnlockStepIds: unlock.roadmapStepIds,
      };
    },

    async saveSettings(body: {
      contactEmail?: unknown;
      contactPhone?: unknown;
      universityUnlockStepIds?: unknown;
      anabinUnlockStepIds?: unknown;
      roadmapUnlockStepIds?: unknown;
    }) {
      const contactEmail = body.contactEmail === undefined ? await store.getContactEmail() : parseContactEmail(body.contactEmail);
      const contactPhone = body.contactPhone === undefined ? await store.getContactPhone() : parseContactPhone(body.contactPhone);
      if (body.contactEmail !== undefined) {
        await store.setContactEmail(contactEmail);
      }
      if (body.contactPhone !== undefined) {
        await store.setContactPhone(contactPhone);
      }
      if (
        body.universityUnlockStepIds !== undefined ||
        body.anabinUnlockStepIds !== undefined ||
        body.roadmapUnlockStepIds !== undefined
      ) {
        const steps = await store.listSteps();
        const known = new Set(
          steps.filter((step) => trackOf(step) === "verification" && !isProfileStep(step)).map((step) => step.id),
        );
        await store.setNavUnlock({
          ...(body.universityUnlockStepIds !== undefined
            ? { universityStepIds: parseStepIdList(body.universityUnlockStepIds).filter((id) => known.has(id)) }
            : {}),
          ...(body.anabinUnlockStepIds !== undefined
            ? { anabinStepIds: parseStepIdList(body.anabinUnlockStepIds).filter((id) => known.has(id)) }
            : {}),
          ...(body.roadmapUnlockStepIds !== undefined
            ? { roadmapStepIds: parseStepIdList(body.roadmapUnlockStepIds).filter((id) => known.has(id)) }
            : {}),
        });
      }
      const unlock = await resolvedNavUnlock();
      return {
        contactEmail,
        contactPhone,
        universityUnlockStepIds: unlock.universityStepIds,
        anabinUnlockStepIds: unlock.anabinStepIds,
        roadmapUnlockStepIds: unlock.roadmapStepIds,
      };
    },

    async createStep(body: unknown) {
      const input = readStepInput(body, false);
      const steps = await store.listSteps();
      const step: ProcedureStepRecord = {
        id: randomUUID(),
        slug: uniqueStepSlug(slugifyStep(input.title.en), new Set(steps.map((item) => item.slug))),
        ...input,
        sortOrder: steps.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1,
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
      const step: ProcedureStepRecord = {
        ...current,
        ...input,
        track: body && typeof body === "object" && "track" in body ? input.track : current.track,
        updatedAt: nowIso(),
      };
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
      const currentStep = steps.find((step) => step.id === id);
      const trackSteps = steps.filter((step) => currentStep && trackOf(step) === trackOf(currentStep));
      const index = trackSteps.findIndex((step) => step.id === id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= trackSteps.length) {
        throw new ParcoursError(400, "VALIDATION", "This step cannot move further.");
      }
      const current = trackSteps[index]!;
      const swap = trackSteps[nextIndex]!;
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
  const statusNote = readLocalized(input.statusNote, 4000, false);
  if (!title || !description || !statusNote) {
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
    statusNote,
    requiresVerification: input.requiresVerification === true,
    allowStudentEdit: input.allowStudentEdit !== false,
    published: input.published === true,
    track: (input.track === "roadmap" ? "roadmap" : "verification") as ProcedureStepRecord["track"],
    fields,
    rules,
  };
}
