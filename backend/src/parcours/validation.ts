import {
  emptyText,
  ParcoursError,
  STEP_FIELD_TYPES,
  type LocalizedText,
  type RuleMatch,
  type RuleOutcome,
  type StepField,
  type StepFieldType,
  type StepOption,
  type StepRule,
} from "./types.js";

const KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,40}$/;
const ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const FILE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function invalid(message: string): never {
  throw new ParcoursError(400, "VALIDATION", message);
}

export function readLocalized(value: unknown, max: number, required = true): LocalizedText | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return required ? null : emptyText();
  }
  const input = value as Record<string, unknown>;
  const result = emptyText();
  for (const locale of ["en", "fr", "ar"] as const) {
    const current = typeof input[locale] === "string" ? input[locale].trim() : "";
    if (current.length > max) {
      return null;
    }
    result[locale] = current;
  }
  if (required && (!result.en || !result.fr || !result.ar)) {
    return null;
  }
  return result;
}

function isFieldType(value: unknown): value is StepFieldType {
  return typeof value === "string" && (STEP_FIELD_TYPES as readonly string[]).includes(value);
}

export function parseFields(value: unknown): StepField[] {
  if (!Array.isArray(value) || value.length > 40) {
    invalid("Send the step fields.");
  }

  const fields: StepField[] = [];
  const keys = new Set<string>();

  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      invalid("Each field needs a label and a type.");
    }
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const key = typeof item.key === "string" ? item.key.trim() : "";
    const label = readLocalized(item.label, 200);
    const placeholder = readLocalized(item.placeholder, 200, false) ?? emptyText();
    const help = readLocalized(item.help, 500, false) ?? emptyText();

    if (!ID_PATTERN.test(id) || !KEY_PATTERN.test(key) || keys.has(key) || !isFieldType(item.type) || typeof item.required !== "boolean" || !label) {
      invalid("Each field needs a unique key, a type, and labels in English, French, and Arabic.");
    }

    const options: StepOption[] = [];
    if (item.type === "select" || item.type === "radio") {
      if (!Array.isArray(item.options) || item.options.length < 1 || item.options.length > 30) {
        invalid("Choice fields need at least one option.");
      }
      const values = new Set<string>();
      for (const rawOption of item.options) {
        if (!rawOption || typeof rawOption !== "object" || Array.isArray(rawOption)) {
          invalid("Each option needs a value and a label.");
        }
        const option = rawOption as Record<string, unknown>;
        const optionId = typeof option.id === "string" ? option.id.trim() : "";
        const optionValue = typeof option.value === "string" ? option.value.trim() : "";
        const optionLabel = readLocalized(option.label, 160);
        if (!ID_PATTERN.test(optionId) || !optionValue || optionValue.length > 80 || values.has(optionValue) || !optionLabel) {
          invalid("Each option needs a value and labels in English, French, and Arabic.");
        }
        values.add(optionValue);
        options.push({ id: optionId, value: optionValue, label: optionLabel });
      }
    }

    const section = readLocalized(item.section, 160, false) ?? emptyText();
    const fillFrom = typeof item.fillFrom === "string" ? item.fillFrom.trim() : "";
    if (fillFrom && fillFrom !== "email" && !KEY_PATTERN.test(fillFrom)) {
      invalid("A settings field name is invalid.");
    }

    let showWhen: StepField["showWhen"] = null;
    if (item.showWhen != null) {
      if (!item.showWhen || typeof item.showWhen !== "object" || Array.isArray(item.showWhen)) {
        invalid("A field condition is invalid.");
      }
      const condition = item.showWhen as Record<string, unknown>;
      const conditionKey = typeof condition.key === "string" ? condition.key.trim() : "";
      const conditionValue = typeof condition.value === "string" ? condition.value.trim() : "";
      if (!KEY_PATTERN.test(conditionKey) || !conditionValue) {
        invalid("A field condition is invalid.");
      }
      showWhen = { key: conditionKey, value: conditionValue };
    }

    keys.add(key);
    fields.push({
      id,
      key,
      type: item.type,
      required: item.required,
      label,
      placeholder,
      help,
      options,
      showWhen,
      section,
      fillFrom,
    });
  }

  return fields;
}

function isMatch(value: unknown): value is RuleMatch {
  return value === "equals" || value === "status";
}

function isOutcome(value: unknown): value is RuleOutcome {
  return value === "continue" || value === "verify" || value === "block";
}

export function parseRules(value: unknown, fields: StepField[]): StepRule[] {
  if (value == null) {
    return [];
  }
  if (!Array.isArray(value) || value.length > 30) {
    invalid("Send the automatic rules.");
  }

  const keys = new Set(fields.map((field) => field.key));
  return value.map((raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      invalid("Each rule needs a field and an outcome.");
    }
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const fieldKey = typeof item.fieldKey === "string" ? item.fieldKey.trim() : "";
    const ruleValue = typeof item.value === "string" ? item.value.trim() : "";
    const message = readLocalized(item.message, 600, false) ?? emptyText();
    const linkLabel = readLocalized(item.linkLabel, 160, false) ?? emptyText();
    const linkUrl = typeof item.linkUrl === "string" ? item.linkUrl.trim() : "";

    if (!ID_PATTERN.test(id) || !keys.has(fieldKey) || !isMatch(item.match) || !isOutcome(item.outcome)) {
      invalid("Each rule needs a field from this step and an outcome.");
    }
    if (ruleValue.length > 80) {
      invalid("A rule value is too long.");
    }
    if (linkUrl && !/^https:\/\/[^\s]+$/i.test(linkUrl)) {
      invalid("A rule link must start with https://.");
    }
    if (item.outcome === "block" && !message.en && !message.fr && !message.ar) {
      invalid("A blocking rule needs a message.");
    }

    return {
      id,
      fieldKey,
      match: item.match,
      value: ruleValue,
      outcome: item.outcome,
      message,
      linkUrl,
      linkLabel,
      showContact: item.showContact === true,
    };
  });
}

export function parseHelpUrl(value: unknown): string {
  if (value == null || value === "") {
    return "";
  }
  if (typeof value !== "string" || !/^https:\/\/[^\s]+$/i.test(value.trim()) || value.trim().length > 400) {
    invalid("The help link must start with https://.");
  }
  return value.trim();
}

export function parseContactPhone(value: unknown): string {
  if (typeof value !== "string") {
    invalid("Enter a contact phone number.");
  }
  const phone = value.trim();
  if (!/^[0-9+ ]{6,20}$/.test(phone)) {
    invalid("Enter a contact phone number.");
  }
  return phone;
}

export function parseStepIdList(value: unknown): string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    invalid("Choose the steps that unlock this page.");
  }
  const ids = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set(ids)];
}

export function parseContactEmail(value: unknown): string {
  if (typeof value !== "string" || !EMAIL_PATTERN.test(value.trim()) || value.trim().length > 160) {
    invalid("Enter a valid contact email.");
  }
  return value.trim();
}

export function fieldVisible(field: StepField, answers: Record<string, string>): boolean {
  if (!field.showWhen) {
    return true;
  }
  return (answers[field.showWhen.key] ?? "") === field.showWhen.value;
}

export function parseAnswers(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    invalid("Send the step answers.");
  }
  const answers: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!KEY_PATTERN.test(key) || typeof entry !== "string" || entry.length > 4000) {
      invalid("One of the answers is invalid.");
    }
    answers[key] = entry.trim();
  }
  return answers;
}

export function fileIds(value: string): string[] {
  if (!value) {
    return [];
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function validateAnswers(
  fields: StepField[],
  answers: Record<string, string>,
  options: {
    institutionIds: Set<string>;
    fileIdsForStep: Set<string>;
  },
): Record<string, string> {
  const cleaned: Record<string, string> = {};

  for (const field of fields) {
    if (!fieldVisible(field, answers)) {
      continue;
    }
    const current = answers[field.key] ?? "";

    const required = field.required !== false;

    if (field.type === "checkbox") {
      if (current && current !== "true" && current !== "false") {
        invalid("A checkbox answer is invalid.");
      }
      if (required && current !== "true") {
        invalid("Complete every required field.");
      }
      cleaned[field.key] = current === "true" ? "true" : "false";
      continue;
    }

    if (!current) {
      if (required) {
        invalid("Complete every required field.");
      }
      cleaned[field.key] = "";
      continue;
    }

    if (field.type === "date" && !DATE_PATTERN.test(current)) {
      invalid("Enter a valid date.");
    }
    if ((field.type === "select" || field.type === "radio") && !field.options.some((option) => option.value === current)) {
      invalid("Choose one of the listed options.");
    }
    if (field.type === "anabin" && !options.institutionIds.has(current)) {
      invalid("Choose an institution from the Anabin list.");
    }
    if (field.type === "file") {
      const ids = fileIds(current);
      if (ids.length < 1 || ids.length > 10 || ids.some((id) => !FILE_ID_PATTERN.test(id) || !options.fileIdsForStep.has(id))) {
        invalid("Upload the required file for this step.");
      }
      cleaned[field.key] = ids.join(",");
      continue;
    }
    if (field.type !== "anabin" && current.length > 2000) {
      invalid("One of the answers is too long.");
    }
    cleaned[field.key] = current;
  }

  return cleaned;
}

export const ALLOWED_STEP_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
export const MAX_STEP_FILE_BYTES = 10 * 1024 * 1024;
