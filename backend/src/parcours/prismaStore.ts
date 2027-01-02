import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { loadAnabinCatalog } from "../anabin/store.js";
import { institutionPageUrl, isAnabinId } from "../anabin/types.js";
import { DEFAULT_CONTACT_EMAIL, DEFAULT_CONTACT_PHONE } from "./seed.js";
import type { ParcoursStore } from "./store.js";
import {
  emptyResult,
  type LocalizedText,
  type ProcedureStepRecord,
  type StepEventRecord,
  type StepField,
  type StepFileRecord,
  type StepResult,
  type StepRule,
  type StepStatus,
  type StudentStepRecord,
} from "./types.js";

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function readIdList(value: Prisma.JsonValue | null | undefined): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function readLocalizedNote(value: Prisma.JsonValue | null | undefined): LocalizedText {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { en: "", fr: "", ar: "" };
  }
  const input = value as Record<string, unknown>;
  return {
    en: typeof input.en === "string" ? input.en : "",
    fr: typeof input.fr === "string" ? input.fr : "",
    ar: typeof input.ar === "string" ? input.ar : "",
  };
}

function readStep(row: {
  id: string;
  slug: string;
  title: Prisma.JsonValue;
  description: Prisma.JsonValue;
  helpUrl: string;
  statusNote?: Prisma.JsonValue;
  sortOrder: number;
  track: string;
  requiresVerification: boolean;
  allowStudentEdit: boolean;
  published: boolean;
  fields: Prisma.JsonValue;
  rules: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}): ProcedureStepRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title as LocalizedText,
    description: (row.description as LocalizedText) ?? { en: "", fr: "", ar: "" },
    helpUrl: row.helpUrl,
    statusNote: readLocalizedNote(row.statusNote),
    sortOrder: row.sortOrder,
    track: row.track === "roadmap" ? "roadmap" : "verification",
    requiresVerification: row.requiresVerification,
    allowStudentEdit: row.allowStudentEdit,
    published: row.published,
    fields: Array.isArray(row.fields) ? (row.fields as StepField[]) : [],
    rules: Array.isArray(row.rules) ? (row.rules as StepRule[]) : [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function readStudentStep(row: {
  id: string;
  studentId: string;
  stepId: string;
  status: string;
  answers: Prisma.JsonValue;
  comment: string;
  result: Prisma.JsonValue;
  submittedAt: Date | null;
  updatedAt: Date;
}): StudentStepRecord {
  const answers =
    row.answers && typeof row.answers === "object" && !Array.isArray(row.answers)
      ? (row.answers as Record<string, string>)
      : {};
  const result =
    row.result && typeof row.result === "object" && !Array.isArray(row.result)
      ? { ...emptyResult(), ...(row.result as Partial<StepResult>) }
      : emptyResult();
  return {
    id: row.id,
    studentId: row.studentId,
    stepId: row.stepId,
    status: row.status as StepStatus,
    answers,
    comment: row.comment,
    result,
    submittedAt: iso(row.submittedAt),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createPrismaStore(prisma: PrismaClient): ParcoursStore {
  return {
    async listSteps() {
      const rows = await prisma.procedureStep.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
      return rows.map(readStep);
    },
    async getStep(id) {
      const row = await prisma.procedureStep.findUnique({ where: { id } });
      return row ? readStep(row) : null;
    },
    async saveStep(step) {
      const data = {
        slug: step.slug,
        title: asJson(step.title),
        description: asJson(step.description),
        helpUrl: step.helpUrl,
        statusNote: asJson(step.statusNote ?? { en: "", fr: "", ar: "" }),
        sortOrder: step.sortOrder,
        track: step.track,
        requiresVerification: step.requiresVerification,
        allowStudentEdit: step.allowStudentEdit,
        published: step.published,
        fields: asJson(step.fields),
        rules: asJson(step.rules),
      };
      await prisma.procedureStep.upsert({
        where: { id: step.id },
        create: { id: step.id, ...data },
        update: data,
      });
    },
    async deleteStep(id) {
      await prisma.procedureStep.delete({ where: { id } }).catch(() => undefined);
    },
    async listStudentSteps(studentId) {
      const rows = await prisma.studentStep.findMany({ where: { studentId } });
      return rows.map(readStudentStep);
    },
    async getStudentStep(studentId, stepId) {
      const row = await prisma.studentStep.findUnique({
        where: { studentId_stepId: { studentId, stepId } },
      });
      return row ? readStudentStep(row) : null;
    },
    async saveStudentStep(row) {
      const data = {
        status: row.status,
        answers: asJson(row.answers),
        comment: row.comment,
        result: asJson(row.result),
        submittedAt: row.submittedAt ? new Date(row.submittedAt) : null,
      };
      await prisma.studentStep.upsert({
        where: { studentId_stepId: { studentId: row.studentId, stepId: row.stepId } },
        create: { id: row.id, studentId: row.studentId, stepId: row.stepId, ...data },
        update: data,
      });
    },
    async listSubmitted() {
      const rows = await prisma.studentStep.findMany({
        where: { status: "submitted" },
        orderBy: { submittedAt: "asc" },
      });
      return rows.map(readStudentStep);
    },
    async listAllStudentSteps() {
      const rows = await prisma.studentStep.findMany();
      return rows.map(readStudentStep);
    },
    async saveFile(file) {
      await prisma.stepFile.create({
        data: {
          id: file.id,
          studentId: file.studentId,
          studentStepId: file.studentStepId,
          fieldKey: file.fieldKey,
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
          contentBase64: file.contentBase64,
        },
      });
    },
    async getFile(id) {
      const row = await prisma.stepFile.findUnique({ where: { id } });
      if (!row) {
        return null;
      }
      return {
        id: row.id,
        studentId: row.studentId,
        studentStepId: row.studentStepId,
        fieldKey: row.fieldKey,
        fileName: row.fileName,
        mimeType: row.mimeType,
        sizeBytes: row.sizeBytes,
        contentBase64: row.contentBase64,
        createdAt: row.createdAt.toISOString(),
      };
    },
    async listFiles(studentStepId) {
      const rows = await prisma.stepFile.findMany({
        where: { studentStepId },
        orderBy: { createdAt: "asc" },
      });
      return rows.map((row) => ({
        id: row.id,
        studentId: row.studentId,
        studentStepId: row.studentStepId,
        fieldKey: row.fieldKey,
        fileName: row.fileName,
        mimeType: row.mimeType,
        sizeBytes: row.sizeBytes,
        contentBase64: row.contentBase64,
        createdAt: row.createdAt.toISOString(),
      }));
    },
    async addEvent(event: StepEventRecord) {
      await prisma.stepEvent.create({
        data: {
          id: event.id,
          studentId: event.studentId,
          stepId: event.stepId,
          actorId: event.actorId,
          actorRole: event.actorRole,
          action: event.action,
          comment: event.comment,
        },
      });
    },
    async listEvents(studentId) {
      const rows = await prisma.stepEvent.findMany({
        where: { studentId },
        orderBy: { createdAt: "asc" },
      });
      return rows.map((row) => ({
        id: row.id,
        studentId: row.studentId,
        stepId: row.stepId,
        actorId: row.actorId,
        actorRole: row.actorRole,
        action: row.action,
        comment: row.comment,
        createdAt: row.createdAt.toISOString(),
      }));
    },
    async getContactEmail() {
      const row = await prisma.procedureSetting.findUnique({ where: { id: "default" } });
      return row?.contactEmail || DEFAULT_CONTACT_EMAIL;
    },
    async setContactEmail(email) {
      await prisma.procedureSetting.upsert({
        where: { id: "default" },
        create: { id: "default", contactEmail: email },
        update: { contactEmail: email },
      });
    },
    async getContactPhone() {
      const row = await prisma.procedureSetting.findUnique({ where: { id: "default" } });
      return row?.contactPhone || DEFAULT_CONTACT_PHONE;
    },
    async setContactPhone(phone) {
      await prisma.procedureSetting.upsert({
        where: { id: "default" },
        create: { id: "default", contactPhone: phone },
        update: { contactPhone: phone },
      });
    },
    async getNavUnlock() {
      const row = await prisma.procedureSetting.findUnique({ where: { id: "default" } });
      return {
        universityStepIds: readIdList(row?.universityUnlockStepIds),
        anabinStepIds: readIdList(row?.anabinUnlockStepIds),
        roadmapStepIds: readIdList(row?.roadmapUnlockStepIds),
        configured: Boolean(row?.navUnlockConfigured),
        roadmapConfigured: Boolean(row?.roadmapUnlockConfigured),
      };
    },
    async setNavUnlock(input) {
      await prisma.procedureSetting.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          universityUnlockStepIds: input.universityStepIds ?? [],
          anabinUnlockStepIds: input.anabinStepIds ?? [],
          roadmapUnlockStepIds: input.roadmapStepIds ?? [],
          navUnlockConfigured: input.universityStepIds !== undefined || input.anabinStepIds !== undefined,
          roadmapUnlockConfigured: input.roadmapStepIds !== undefined,
        },
        update: {
          ...(input.universityStepIds !== undefined ? { universityUnlockStepIds: input.universityStepIds } : {}),
          ...(input.anabinStepIds !== undefined ? { anabinUnlockStepIds: input.anabinStepIds } : {}),
          ...(input.roadmapStepIds !== undefined ? { roadmapUnlockStepIds: input.roadmapStepIds } : {}),
          ...(input.universityStepIds !== undefined || input.anabinStepIds !== undefined ? { navUnlockConfigured: true } : {}),
          ...(input.roadmapStepIds !== undefined ? { roadmapUnlockConfigured: true } : {}),
        },
      });
    },
    async listStudents() {
      const rows = await prisma.profile.findMany({
        where: { role: "student" },
        orderBy: { fullName: "asc" },
        select: { id: true, email: true, fullName: true, extra: true },
      });
      return rows.map((row) => ({
        id: row.id,
        email: row.email,
        fullName: row.fullName,
        extra: row.extra && typeof row.extra === "object" && !Array.isArray(row.extra) ? (row.extra as Record<string, unknown>) : {},
      }));
    },
    async listInstitutions() {
      const catalog = await loadAnabinCatalog();
      return catalog.institutions.map((institution) => ({
        id: institution.id,
        name: institution.name,
        acronym: institution.acronym,
        city: institution.city,
        status: institution.status,
        officialUrl: isAnabinId(institution.id) ? institutionPageUrl(institution.id) : institution.officialUrl,
        searchText: institution.searchText,
      }));
    },
  };
}
