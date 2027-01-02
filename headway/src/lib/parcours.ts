import type { LocalizedText } from "@/lib/forms";

export type StepStatus =
  | "locked"
  | "in_progress"
  | "submitted"
  | "changes_requested"
  | "blocked"
  | "completed";

export type StepFieldType =
  | "text"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "date"
  | "file"
  | "anabin";

export type StepOption = {
  id: string;
  value: string;
  label: LocalizedText;
};

export type StepField = {
  id: string;
  key: string;
  type: StepFieldType;
  required: boolean;
  label: LocalizedText;
  placeholder: LocalizedText;
  help: LocalizedText;
  options: StepOption[];
  showWhen: { key: string; value: string } | null;
  section?: LocalizedText;
  fillFrom?: string;
};

export type StepRule = {
  id: string;
  fieldKey: string;
  match: "equals" | "status";
  value: string;
  outcome: "continue" | "verify" | "block";
  message: LocalizedText;
  linkUrl: string;
  linkLabel: LocalizedText;
  showContact: boolean;
};

export type ProcedureStep = {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  helpUrl: string;
  statusNote: LocalizedText;
  sortOrder: number;
  track: "verification" | "roadmap";
  requiresVerification: boolean;
  allowStudentEdit: boolean;
  published: boolean;
  fields: StepField[];
  rules: StepRule[];
};

export type StepResult = {
  message: LocalizedText;
  linkUrl: string;
  linkLabel: LocalizedText;
  showContact: boolean;
  contactEmail: string;
  institutionName: string;
  institutionStatus: string;
  institutionUrl: string;
};

export type StudentStepProgress = {
  id: string;
  studentId: string;
  stepId: string;
  status: StepStatus;
  answers: Record<string, string>;
  comment: string;
  result: StepResult;
  submittedAt: string | null;
  updatedAt: string;
};

export type StepFileMeta = {
  id: string;
  studentStepId: string;
  fieldKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

export type ParcoursSummary = {
  id: string;
  slug: string;
  index: number;
  track: "verification" | "roadmap";
  title: LocalizedText;
  description: LocalizedText;
  status: StepStatus;
  comment: string;
  result: StepResult;
  updatedAt: string;
};

export type ParcoursList = {
  steps: ParcoursSummary[];
  verificationSteps: ParcoursSummary[];
  profileStep: ParcoursSummary | null;
  roadmapSteps: ParcoursSummary[];
  currentStepId: string | null;
  completed: number;
  total: number;
  contactEmail: string;
  contactPhone: string;
  showUniversity: boolean;
  showAnabin: boolean;
  showRoadmap: boolean;
};

export type InstitutionChoice = {
  id: string;
  name: string;
  acronym: string;
  city: string;
  status: string;
  officialUrl: string;
};

export function fieldVisible(field: StepField, answers: Record<string, string>) {
  if (!field.showWhen) return true;
  return (answers[field.showWhen.key] ?? "") === field.showWhen.value;
}

export function newParcoursId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
