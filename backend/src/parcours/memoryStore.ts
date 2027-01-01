import { DEFAULT_CONTACT_EMAIL, DEFAULT_CONTACT_PHONE } from "./seed.js";
import type { ParcoursStore } from "./store.js";
import type {
  InstitutionChoice,
  ProcedureStepRecord,
  StepEventRecord,
  StepFileRecord,
  StudentStepRecord,
} from "./types.js";

export function createMemoryStore(institutions: InstitutionChoice[] = []): ParcoursStore & {
  setInstitutions(next: InstitutionChoice[]): void;
  addStudent(student: { id: string; email: string; fullName: string }): void;
} {
  const steps = new Map<string, ProcedureStepRecord>();
  const studentSteps = new Map<string, StudentStepRecord>();
  const files = new Map<string, StepFileRecord>();
  const events: StepEventRecord[] = [];
  const students = new Map<string, { id: string; email: string; fullName: string }>();
  let contactEmail = DEFAULT_CONTACT_EMAIL;
  let contactPhone = DEFAULT_CONTACT_PHONE;
  let universityStepIds: string[] = [];
  let anabinStepIds: string[] = [];
  let navUnlockConfigured = false;
  let catalog = institutions;

  const key = (studentId: string, stepId: string) => `${studentId}:${stepId}`;

  return {
    setInstitutions(next) {
      catalog = next;
    },
    addStudent(student) {
      students.set(student.id, student);
    },
    async listSteps() {
      return [...steps.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
    },
    async getStep(id) {
      return steps.get(id) ?? null;
    },
    async saveStep(step) {
      steps.set(step.id, structuredClone(step));
    },
    async deleteStep(id) {
      steps.delete(id);
      for (const [rowKey, row] of studentSteps) {
        if (row.stepId === id) {
          studentSteps.delete(rowKey);
        }
      }
    },
    async listStudentSteps(studentId) {
      return [...studentSteps.values()].filter((row) => row.studentId === studentId).map((row) => structuredClone(row));
    },
    async getStudentStep(studentId, stepId) {
      const row = studentSteps.get(key(studentId, stepId));
      return row ? structuredClone(row) : null;
    },
    async saveStudentStep(row) {
      studentSteps.set(key(row.studentId, row.stepId), structuredClone(row));
    },
    async listSubmitted() {
      return [...studentSteps.values()].filter((row) => row.status === "submitted").map((row) => structuredClone(row));
    },
    async listAllStudentSteps() {
      return [...studentSteps.values()].map((row) => structuredClone(row));
    },
    async saveFile(file) {
      files.set(file.id, structuredClone(file));
    },
    async getFile(id) {
      const file = files.get(id);
      return file ? structuredClone(file) : null;
    },
    async listFiles(studentStepId) {
      return [...files.values()].filter((file) => file.studentStepId === studentStepId).map((file) => structuredClone(file));
    },
    async addEvent(event) {
      events.push(structuredClone(event));
    },
    async listEvents(studentId) {
      return events.filter((event) => event.studentId === studentId).map((event) => structuredClone(event));
    },
    async getContactEmail() {
      return contactEmail;
    },
    async setContactEmail(email) {
      contactEmail = email;
    },
    async getContactPhone() {
      return contactPhone;
    },
    async setContactPhone(phone) {
      contactPhone = phone;
    },
    async getNavUnlock() {
      return {
        universityStepIds: [...universityStepIds],
        anabinStepIds: [...anabinStepIds],
        configured: navUnlockConfigured,
      };
    },
    async setNavUnlock(input) {
      universityStepIds = [...input.universityStepIds];
      anabinStepIds = [...input.anabinStepIds];
      navUnlockConfigured = true;
    },
    async listStudents() {
      return [...students.values()];
    },
    async listInstitutions() {
      return catalog.map((item) => ({ ...item }));
    },
  };
}
