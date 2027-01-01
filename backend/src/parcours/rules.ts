import { emptyResult, emptyText, type InstitutionChoice, type LocalizedText, type StepField, type StepResult, type StepRule } from "./types.js";
import { fieldVisible } from "./validation.js";

export type RuleDecision = {
  outcome: "continue" | "verify" | "block";
  result: StepResult;
};

function institutionFor(fields: StepField[], answers: Record<string, string>, institutions: InstitutionChoice[]) {
  const field = fields.find((item) => item.type === "anabin" && fieldVisible(item, answers));
  if (!field) {
    return null;
  }
  const id = answers[field.key] ?? "";
  return institutions.find((item) => item.id === id) ?? null;
}

function matches(rule: StepRule, answers: Record<string, string>, institution: InstitutionChoice | null): boolean {
  if (rule.match === "equals") {
    return (answers[rule.fieldKey] ?? "") === rule.value;
  }
  const status = institution?.status ?? "";
  return status === rule.value;
}

export function decideSubmission(input: {
  fields: StepField[];
  rules: StepRule[];
  requiresVerification: boolean;
  answers: Record<string, string>;
  institutions: InstitutionChoice[];
  contactEmail: string;
}): RuleDecision {
  const institution = institutionFor(input.fields, input.answers, input.institutions);
  const matched = input.rules.find((rule) => matches(rule, input.answers, institution));

  const result: StepResult = {
    ...emptyResult(),
    contactEmail: input.contactEmail,
    institutionName: institution?.name ?? "",
    institutionStatus: institution ? institution.status || "missing" : "",
    institutionUrl: institution?.officialUrl ?? "",
  };

  if (matched) {
    result.message = matched.message;
    result.linkUrl = matched.linkUrl;
    result.linkLabel = matched.linkLabel;
    result.showContact = matched.showContact;
    return { outcome: matched.outcome, result };
  }

  return {
    outcome: input.requiresVerification ? "verify" : "continue",
    result,
  };
}

export function hasMessage(message: LocalizedText): boolean {
  return Boolean(message.en || message.fr || message.ar);
}

export function emptyMessage(): LocalizedText {
  return emptyText();
}
