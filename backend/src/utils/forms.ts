export const FORM_LOCALES = ["en", "fr", "ar"] as const;
export type FormLocale = (typeof FORM_LOCALES)[number];

export type LocalizedText = Record<FormLocale, string>;

export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "date",
  "select",
  "radio",
  "checkbox",
  "country",
  "phone",
  "file",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export type FormOption = {
  id: string;
  value: string;
  label: LocalizedText;
};

export type FieldCondition = {
  key: string;
  value?: string;
};

export type FormField = {
  id: string;
  key: string;
  type: FieldType;
  required: boolean;
  label: LocalizedText;
  placeholder: LocalizedText;
  options: FormOption[];
  showWhen: FieldCondition | null;
};

export type FormDefinition = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  fields: FormField[];
};

export type FormCatalog = {
  profile: FormDefinition;
  steps: FormDefinition[];
};

export type FormAnswers = Record<string, Record<string, string>>;

const KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,40}$/;
const ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_PATTERN = /^\d{6,15}$/;
const FILE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const MAX_FILES_PER_FIELD = 10;

export const COUNTRY_CODES = new Set([
  "TN",
  "DZ",
  "MA",
  "LY",
  "MR",
  "EG",
  "FR",
  "DE",
  "IT",
  "BE",
  "ES",
  "CA",
  "US",
  "GB",
  "TR",
  "SA",
  "AE",
]);

function text(en: string, fr: string, ar: string): LocalizedText {
  return { en, fr, ar };
}

function field(
  key: string,
  type: FieldType,
  required: boolean,
  label: LocalizedText,
  placeholder: LocalizedText = text("", "", ""),
  options: FormOption[] = [],
  showWhen: FieldCondition | null = null,
): FormField {
  return {
    id: key,
    key,
    type,
    required,
    label,
    placeholder,
    options,
    showWhen,
  };
}

export function emptyText(): LocalizedText {
  return { en: "", fr: "", ar: "" };
}

export function defaultCatalog(): FormCatalog {
  return {
    profile: {
      id: "profile",
      title: text("Profile", "Profil", "الملف الشخصي"),
      description: text(
        "Your personal details.",
        "Vos informations personnelles.",
        "معلوماتك الشخصية.",
      ),
      fields: [
        field("firstName", "text", true, text("First name", "Prénom", "الاسم")),
        field("lastName", "text", true, text("Last name", "Nom", "اللقب")),
        field("birthDate", "date", true, text("Date of birth", "Date de naissance", "تاريخ الميلاد")),
        field("country", "country", true, text("Country", "Pays", "البلد")),
        field("phone", "phone", true, text("Phone number", "Numéro de téléphone", "رقم الهاتف")),
      ],
    },
    steps: [
      {
        id: "passport",
        title: text("My passport", "Mon passeport", "جواز سفري"),
        description: text(
          "Enter the information from your travel document.",
          "Saisissez les informations de votre document de voyage.",
          "أدخل معلومات وثيقة سفرك.",
        ),
        fields: [
          field(
            "passportNumber",
            "text",
            true,
            text("Passport number", "Numéro de passeport", "رقم جواز السفر"),
            text("Passport number", "Numéro fictif", "رقم جواز السفر"),
          ),
          field(
            "issuingCountry",
            "country",
            true,
            text("Issuing country", "Pays de délivrance", "بلد الإصدار"),
          ),
          field("issueDate", "date", true, text("Issue date", "Date de délivrance", "تاريخ الإصدار")),
          field(
            "expiryDate",
            "date",
            true,
            text("Expiry date", "Date d'expiration", "تاريخ الانتهاء"),
          ),
          field(
            "issuingAuthority",
            "text",
            false,
            text("Issuing authority", "Autorité de délivrance", "سلطة الإصدار"),
            text(
              "Authority shown on the passport",
              "Autorité indiquée sur le passeport",
              "السلطة المذكورة في جواز السفر",
            ),
          ),
        ],
      },
      {
        id: "studies",
        title: text("Study project", "Projet d'études", "المشروع الدراسي"),
        description: text(
          "Tell us about the studies you want to follow.",
          "Parlez-nous des études que vous voulez suivre.",
          "حدّثنا عن الدراسة التي تريد متابعتها.",
        ),
        fields: [
          field(
            "currentLevel",
            "text",
            true,
            text("Current level", "Niveau actuel", "المستوى الحالي"),
            text("Bachelor, Master...", "Licence, Master...", "إجازة، ماجستير..."),
          ),
          field(
            "field",
            "text",
            true,
            text("Field of study", "Domaine d'études", "مجال الدراسة"),
            text("Computer science", "Informatique", "إعلامية"),
          ),
          field(
            "intake",
            "text",
            true,
            text("Target intake", "Rentrée visée", "الدخول المستهدف"),
            text("Winter 2027", "Hiver 2027", "شتاء 2027"),
          ),
        ],
      },
      {
        id: "university",
        title: text("Choose my university", "Choisir mon université", "اختيار جامعتي"),
        description: text(
          "Add the university and program you prefer.",
          "Ajoutez l'université et le programme que vous préférez.",
          "أضف الجامعة والبرنامج اللذين تفضّلهما.",
        ),
        fields: [
          field(
            "preferredCity",
            "text",
            true,
            text("Preferred city", "Ville préférée", "المدينة المفضلة"),
            text("Munich", "Munich", "ميونخ"),
          ),
          field(
            "preferredUniversity",
            "text",
            true,
            text("Preferred university", "Université préférée", "الجامعة المفضلة"),
          ),
          field("program", "text", true, text("Program", "Programme", "البرنامج")),
          field(
            "address",
            "text",
            true,
            text("Address", "Adresse", "العنوان"),
            text("Street and number", "Rue et numéro", "الشارع والرقم"),
            [],
            { key: "preferredCity" },
          ),
        ],
      },
      {
        id: "finance",
        title: text("Funding", "Financement", "التمويل"),
        description: text(
          "Say how the studies will be funded.",
          "Indiquez comment les études seront financées.",
          "حدّد كيف سيتم تمويل الدراسة.",
        ),
        fields: [
          field(
            "fundingSource",
            "select",
            true,
            text("Funding source", "Source de financement", "مصدر التمويل"),
            text("", "", ""),
            [
              {
                id: "family",
                value: "family",
                label: text("Family", "Famille", "العائلة"),
              },
              {
                id: "scholarship",
                value: "scholarship",
                label: text("Scholarship", "Bourse", "منحة"),
              },
              {
                id: "other",
                value: "other",
                label: text("Other", "Autre", "آخر"),
              },
            ],
          ),
          field(
            "blockedAccount",
            "radio",
            true,
            text("Blocked account", "Compte bloqué", "الحساب المجمد"),
            text("", "", ""),
            [
              { id: "yes", value: "yes", label: text("Yes", "Oui", "نعم") },
              { id: "no", value: "no", label: text("No", "Non", "لا") },
            ],
          ),
        ],
      },
      {
        id: "documents",
        title: text("My documents", "Mes documents", "وثائقي"),
        description: text(
          "Say which documents are ready.",
          "Indiquez quels documents sont prêts.",
          "حدّد الوثائق الجاهزة.",
        ),
        fields: [
          field("diploma", "checkbox", false, text("Diploma ready", "Diplôme prêt", "الشهادة جاهزة")),
          field(
            "diplomaFile",
            "file",
            true,
            text("Diploma file", "Fichier du diplôme", "ملف الشهادة"),
            text("Upload any files", "Téléversez n'importe quels fichiers", "ارفع أي ملفات"),
            [],
            { key: "diploma" },
          ),
          field(
            "transcripts",
            "checkbox",
            false,
            text("Transcripts ready", "Relevés prêts", "كشوف الأعداد جاهزة"),
          ),
          field(
            "transcriptsFile",
            "file",
            true,
            text("Transcripts file", "Fichier des relevés", "ملف كشوف الأعداد"),
            text("Upload any files", "Téléversez n'importe quels fichiers", "ارفع أي ملفات"),
            [],
            { key: "transcripts" },
          ),
          field(
            "languageCertificate",
            "checkbox",
            false,
            text("Language certificate ready", "Certificat de langue prêt", "شهادة اللغة جاهزة"),
          ),
          field(
            "languageCertificateFile",
            "file",
            true,
            text(
              "Language certificate file",
              "Fichier du certificat de langue",
              "ملف شهادة اللغة",
            ),
            text("Upload any files", "Téléversez n'importe quels fichiers", "ارفع أي ملفات"),
            [],
            { key: "languageCertificate" },
          ),
        ],
      },
    ],
  };
}

function readLocalized(value: unknown, max: number): LocalizedText | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const input = value as Record<string, unknown>;
  const result = emptyText();

  for (const locale of FORM_LOCALES) {
    if (typeof input[locale] !== "string") {
      return null;
    }
    const trimmed = input[locale].trim();
    if (!trimmed || trimmed.length > max) {
      return null;
    }
    result[locale] = trimmed;
  }

  return result;
}

function readOptionalLocalized(value: unknown, max: number): LocalizedText | null {
  if (value == null) {
    return emptyText();
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const input = value as Record<string, unknown>;
  const result = emptyText();

  for (const locale of FORM_LOCALES) {
    const raw = input[locale];
    if (raw == null || raw === "") {
      result[locale] = "";
      continue;
    }
    if (typeof raw !== "string" || raw.trim().length > max) {
      return null;
    }
    result[locale] = raw.trim();
  }

  return result;
}

function isFieldType(value: unknown): value is FieldType {
  return typeof value === "string" && (FIELD_TYPES as readonly string[]).includes(value);
}

export function readFormDefinition(value: unknown, expectedId?: string): FormDefinition | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const input = value as Record<string, unknown>;
  const id = typeof input.id === "string" ? input.id.trim() : "";
  const title = readLocalized(input.title, 120);
  const description = readOptionalLocalized(input.description, 400);

  if (!ID_PATTERN.test(id) || !title || !description) {
    return null;
  }
  if (expectedId && id !== expectedId) {
    return null;
  }
  if (!Array.isArray(input.fields) || input.fields.length > 40) {
    return null;
  }

  const fields: FormField[] = [];
  const keys = new Set<string>();

  for (const rawField of input.fields) {
    if (!rawField || typeof rawField !== "object" || Array.isArray(rawField)) {
      return null;
    }

    const item = rawField as Record<string, unknown>;
    const fieldId = typeof item.id === "string" ? item.id.trim() : "";
    const key = typeof item.key === "string" ? item.key.trim() : "";
    const label = readLocalized(item.label, 160);
    const placeholder = readOptionalLocalized(item.placeholder, 160);

    if (
      !ID_PATTERN.test(fieldId) ||
      !KEY_PATTERN.test(key) ||
      keys.has(key) ||
      !isFieldType(item.type) ||
      typeof item.required !== "boolean" ||
      !label ||
      !placeholder
    ) {
      return null;
    }

    const options: FormOption[] = [];
    if (item.type === "select" || item.type === "radio") {
      if (!Array.isArray(item.options) || item.options.length < 1 || item.options.length > 30) {
        return null;
      }

      const values = new Set<string>();
      for (const rawOption of item.options) {
        if (!rawOption || typeof rawOption !== "object" || Array.isArray(rawOption)) {
          return null;
        }
        const option = rawOption as Record<string, unknown>;
        const optionId = typeof option.id === "string" ? option.id.trim() : "";
        const optionValue = typeof option.value === "string" ? option.value.trim() : "";
        const optionLabel = readLocalized(option.label, 120);
        if (
          !ID_PATTERN.test(optionId) ||
          !optionValue ||
          optionValue.length > 80 ||
          values.has(optionValue) ||
          !optionLabel
        ) {
          return null;
        }
        values.add(optionValue);
        options.push({ id: optionId, value: optionValue, label: optionLabel });
      }
    }

    let showWhen: FieldCondition | null = null;
    if (item.showWhen != null) {
      if (!item.showWhen || typeof item.showWhen !== "object" || Array.isArray(item.showWhen)) {
        return null;
      }
      const condition = item.showWhen as Record<string, unknown>;
      const conditionKey = typeof condition.key === "string" ? condition.key.trim() : "";
      if (!KEY_PATTERN.test(conditionKey)) {
        return null;
      }
      showWhen = { key: conditionKey };
    }

    keys.add(key);
    fields.push({
      id: fieldId,
      key,
      type: item.type,
      required: item.required,
      label,
      placeholder,
      options,
      showWhen,
    });
  }

  const fieldKeys = new Set(fields.map((field) => field.key));
  if (fields.some((field) => field.showWhen && !fieldKeys.has(field.showWhen.key))) {
    return null;
  }

  return { id, title, description, fields };
}

export function readSteps(value: unknown): FormDefinition[] | null {
  if (!Array.isArray(value) || value.length > 20) {
    return null;
  }

  const steps: FormDefinition[] = [];
  const ids = new Set<string>();

  for (const raw of value) {
    const form = readFormDefinition(raw);
    if (!form || form.id === "profile" || ids.has(form.id)) {
      return null;
    }
    ids.add(form.id);
    steps.push(form);
  }

  return steps;
}

export function readCatalog(value: unknown): FormCatalog | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const input = value as Record<string, unknown>;
  const profile = readFormDefinition(input.profile, "profile");
  const steps = readSteps(input.steps);
  if (!profile || !steps) {
    return null;
  }

  return { profile, steps };
}

function companionKey(field: FormField) {
  return field.key === "phone" ? "phoneCountry" : `${field.key}Country`;
}

export function isFieldFilled(value: string | undefined) {
  return Boolean(value?.trim());
}

export function parseFileIds(value: string | undefined) {
  if (!value?.trim()) {
    return [] as string[];
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isFileIdList(value: string) {
  const ids = parseFileIds(value);
  return (
    ids.length > 0 &&
    ids.length <= MAX_FILES_PER_FIELD &&
    ids.every((id) => FILE_ID_PATTERN.test(id)) &&
    new Set(ids).size === ids.length
  );
}

export function isFieldVisible(field: FormField, values: Record<string, string>) {
  if (!field.showWhen) {
    return true;
  }
  return isFieldFilled(values[field.showWhen.key]);
}

export function readFormValues(
  form: FormDefinition,
  value: unknown,
  requireComplete: boolean,
): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const input = value as Record<string, unknown>;
  const result: Record<string, string> = {};

  for (const field of form.fields) {
    const raw = input[field.key];
    const textValue = typeof raw === "string" ? raw.trim() : "";
    const limit = field.type === "textarea" ? 2000 : 500;
    const visible = isFieldVisible(field, {
      ...Object.fromEntries(
        Object.entries(input).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
      ),
    });

    if (!visible) {
      result[field.key] = textValue.length <= limit ? textValue : "";
      continue;
    }

    if (textValue.length > limit) {
      return null;
    }

    if (!textValue) {
      if (requireComplete && field.required) {
        return null;
      }
      result[field.key] = "";
      if (field.type === "phone") {
        result[companionKey(field)] = "";
      }
      continue;
    }

    if (field.type === "file" && !isFileIdList(textValue)) {
      return null;
    }

    if (field.type === "date" && !DATE_PATTERN.test(textValue)) {
      return null;
    }
    if (field.type === "number" && !/^-?\d+(\.\d+)?$/.test(textValue)) {
      return null;
    }
    if (field.type === "checkbox") {
      if (textValue !== "true" && textValue !== "false") {
        return null;
      }
      if (requireComplete && field.required && textValue !== "true") {
        return null;
      }
      result[field.key] = textValue === "true" ? "true" : "false";
      continue;
    }
    if (field.type === "country" && !COUNTRY_CODES.has(textValue)) {
      return null;
    }
    if (
      (field.type === "select" || field.type === "radio") &&
      !field.options.some((option) => option.value === textValue)
    ) {
      return null;
    }
    if (field.type === "phone") {
      const phone = textValue.replace(/\s+/g, "");
      const countryRaw = input[companionKey(field)];
      const country = typeof countryRaw === "string" ? countryRaw.trim().toUpperCase() : "";
      if (!PHONE_PATTERN.test(phone) || !COUNTRY_CODES.has(country)) {
        return null;
      }
      result[field.key] = phone;
      result[companionKey(field)] = country;
      continue;
    }

    result[field.key] =
      field.type === "file"
        ? parseFileIds(textValue).join(",")
        : field.type === "country"
          ? textValue.toUpperCase()
          : textValue;
  }

  return result;
}

export function isFormComplete(form: FormDefinition, values: Record<string, string> | undefined) {
  const answers = values ?? {};
  const requiredFields = form.fields.filter(
    (field) => field.required && isFieldVisible(field, answers),
  );

  if (requiredFields.length === 0) {
    return answers._saved === "true";
  }

  return requiredFields.every((field) => {
    const current = answers[field.key]?.trim() ?? "";
    if (!current) {
      return false;
    }
    if (field.type === "phone") {
      return Boolean(answers[companionKey(field)]?.trim());
    }
    if (field.type === "checkbox") {
      return current === "true";
    }
    if (field.type === "file") {
      return isFileIdList(current);
    }
    return true;
  });
}

export function readStoredAnswers(extra: Record<string, unknown> | null): FormAnswers {
  const raw = extra?.formAnswers;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const answers: FormAnswers = {};
  for (const [formId, fields] of Object.entries(raw)) {
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
      continue;
    }
    const values: Record<string, string> = {};
    for (const [key, entry] of Object.entries(fields)) {
      if (typeof entry === "string") {
        values[key] = entry;
      }
    }
    answers[formId] = values;
  }
  return answers;
}

export function profileValuesFromExtra(
  form: FormDefinition,
  extra: Record<string, unknown> | null,
  withDefaults = false,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of form.fields) {
    const current = extra?.[field.key];
    values[field.key] = typeof current === "string" ? current : "";
    if (field.type === "phone") {
      const country = extra?.[companionKey(field)];
      values[companionKey(field)] = typeof country === "string" ? country : "";
    }
  }

  if (!withDefaults) {
    return values;
  }

  const countryField = form.fields.find((field) => field.type === "country");
  const countryValue = countryField ? values[countryField.key] || "TN" : "TN";
  if (countryField && !values[countryField.key]) {
    values[countryField.key] = countryValue;
  }
  for (const field of form.fields) {
    if (field.type === "phone" && !values[companionKey(field)]) {
      values[companionKey(field)] = countryValue;
    }
  }
  return values;
}

export function stepProgress(steps: FormDefinition[], answers: FormAnswers) {
  if (steps.length === 0) {
    return 0;
  }
  const completed = steps.filter((step) => isFormComplete(step, answers[step.id])).length;
  return Math.round((completed / steps.length) * 100);
}
