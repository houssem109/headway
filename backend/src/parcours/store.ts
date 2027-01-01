import type {
  InstitutionChoice,
  ProcedureStepRecord,
  StepEventRecord,
  StepFileRecord,
  StudentStepRecord,
} from "./types.js";

export type ParcoursStore = {
  listSteps(): Promise<ProcedureStepRecord[]>;
  getStep(id: string): Promise<ProcedureStepRecord | null>;
  saveStep(step: ProcedureStepRecord): Promise<void>;
  deleteStep(id: string): Promise<void>;
  listStudentSteps(studentId: string): Promise<StudentStepRecord[]>;
  getStudentStep(studentId: string, stepId: string): Promise<StudentStepRecord | null>;
  saveStudentStep(row: StudentStepRecord): Promise<void>;
  listSubmitted(): Promise<StudentStepRecord[]>;
  listAllStudentSteps(): Promise<StudentStepRecord[]>;
  saveFile(file: StepFileRecord): Promise<void>;
  getFile(id: string): Promise<StepFileRecord | null>;
  listFiles(studentStepId: string): Promise<StepFileRecord[]>;
  addEvent(event: StepEventRecord): Promise<void>;
  listEvents(studentId: string): Promise<StepEventRecord[]>;
  getContactEmail(): Promise<string>;
  setContactEmail(email: string): Promise<void>;
  getContactPhone(): Promise<string>;
  setContactPhone(phone: string): Promise<void>;
  getNavUnlock(): Promise<{
    universityStepIds: string[];
    anabinStepIds: string[];
    roadmapStepIds: string[];
    configured: boolean;
    roadmapConfigured: boolean;
  }>;
  setNavUnlock(input: {
    universityStepIds?: string[];
    anabinStepIds?: string[];
    roadmapStepIds?: string[];
  }): Promise<void>;
  listStudents(): Promise<Array<{ id: string; email: string; fullName: string; extra?: Record<string, unknown> }>>;
  listInstitutions(): Promise<InstitutionChoice[]>;
};
