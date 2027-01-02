export const STEP_STATUSES = [
  "locked",
  "in_progress",
  "submitted",
  "changes_requested",
  "blocked",
  "completed",
] as const;

export type StepStatus = (typeof STEP_STATUSES)[number];

export const STEP_FIELD_TYPES = [
  "text",
  "textarea",
  "select",
  "radio",
  "checkbox",
  "date",
  "file",
  "anabin",
] as const;

export type StepFieldType = (typeof STEP_FIELD_TYPES)[number];

export type LocalizedText = { en: string; fr: string; ar: string };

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
  section: LocalizedText;
  fillFrom: string;
};

export type RuleMatch = "equals" | "status";
export type RuleOutcome = "continue" | "verify" | "block";

export type StepRule = {
  id: string;
  fieldKey: string;
  match: RuleMatch;
  value: string;
  outcome: RuleOutcome;
  message: LocalizedText;
  linkUrl: string;
  linkLabel: LocalizedText;
  showContact: boolean;
};

export type ProcedureStepRecord = {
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
  createdAt: string;
  updatedAt: string;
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

export type StudentStepRecord = {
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

export type StepFileRecord = {
  id: string;
  studentId: string;
  studentStepId: string;
  fieldKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  contentBase64: string;
  createdAt: string;
};

export type StepFileMeta = Omit<StepFileRecord, "contentBase64" | "studentId" | "studentStepId"> & {
  studentStepId: string;
};

export type StepEventRecord = {
  id: string;
  studentId: string;
  stepId: string;
  actorId: string;
  actorRole: string;
  action: string;
  comment: string;
  createdAt: string;
};

export type InstitutionChoice = {
  id: string;
  name: string;
  acronym: string;
  city: string;
  status: string;
  officialUrl: string;
  searchText: string;
};

export class ParcoursError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function emptyText(): LocalizedText {
  return { en: "", fr: "", ar: "" };
}

export function emptyResult(): StepResult {
  return {
    message: emptyText(),
    linkUrl: "",
    linkLabel: emptyText(),
    showContact: false,
    contactEmail: "",
    institutionName: "",
    institutionStatus: "",
    institutionUrl: "",
  };
}

export function text(en: string, fr: string, ar: string): LocalizedText {
  return { en, fr, ar };
}
