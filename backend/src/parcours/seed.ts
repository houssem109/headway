import { text, type ProcedureStepRecord, type StepField, type StepRule } from "./types.js";

export const DEFAULT_CONTACT_EMAIL = "houssembenjaafar98@gmail.com";
export const DEFAULT_CONTACT_PHONE = "95398928";

export const SEED_STEP_IDS = {
  university: "11111111-1111-4111-8111-111111111111",
  passport: "22222222-2222-4222-8222-222222222222",
  financing: "33333333-3333-4333-8333-333333333333",
} as const;

function field(partial: Omit<StepField, "placeholder" | "help" | "options" | "showWhen"> & Partial<StepField>): StepField {
  return {
    placeholder: { en: "", fr: "", ar: "" },
    help: { en: "", fr: "", ar: "" },
    options: [],
    showWhen: null,
    ...partial,
  };
}

const blockedMessage = text(
  "Sorry, your university is not recognised in Germany.",
  "Désolé, votre université n'est pas reconnue en Allemagne.",
  "عذرًا، جامعتك غير معترف بها في ألمانيا.",
);

const reviewMessage = text(
  "You must get your university verified with Germany through ZAB career counseling.",
  "Vous devez faire vérifier votre université auprès de l'Allemagne via le conseil en orientation de la ZAB.",
  "يجب التحقق من جامعتك لدى ألمانيا عبر الاستشارة المهنية في ZAB.",
);

const zabLabel = text("ZAB career counseling", "Conseil en orientation ZAB", "الاستشارة المهنية ZAB");

function universityRules(): StepRule[] {
  return [
    {
      id: "rule_hplus",
      fieldKey: "institution",
      match: "status",
      value: "H+",
      outcome: "continue",
      message: text(
        "Your university is recognised in Germany.",
        "Votre université est reconnue en Allemagne.",
        "جامعتك معترف بها في ألمانيا.",
      ),
      linkUrl: "",
      linkLabel: { en: "", fr: "", ar: "" },
      showContact: false,
    },
    {
      id: "rule_hminus",
      fieldKey: "institution",
      match: "status",
      value: "H-",
      outcome: "block",
      message: blockedMessage,
      linkUrl: "",
      linkLabel: { en: "", fr: "", ar: "" },
      showContact: true,
    },
    {
      id: "rule_hpartial",
      fieldKey: "institution",
      match: "status",
      value: "H+/-",
      outcome: "block",
      message: reviewMessage,
      linkUrl: "https://zab.kmk.org/en/career-counseling",
      linkLabel: zabLabel,
      showContact: true,
    },
    {
      id: "rule_missing",
      fieldKey: "institution",
      match: "status",
      value: "",
      outcome: "block",
      message: reviewMessage,
      linkUrl: "https://zab.kmk.org/en/career-counseling",
      linkLabel: zabLabel,
      showContact: true,
    },
  ];
}

export function seedSteps(now = new Date().toISOString()): ProcedureStepRecord[] {
  return [
    {
      id: SEED_STEP_IDS.university,
      slug: "university",
      title: text("Verify your university", "Vérifier votre université", "التحقق من جامعتك"),
      description: text(
        "Choose your Tunisian institution from the Anabin list. We check its recognition status in Germany.",
        "Choisissez votre établissement tunisien dans la liste Anabin. Nous vérifions son statut de reconnaissance en Allemagne.",
        "اختر مؤسستك التونسية من قائمة أنابين. نتحقق من حالة الاعتراف بها في ألمانيا.",
      ),
      helpUrl: "https://anabin.kmk.org/db/institutionen?land=tun",
      sortOrder: 1,
      requiresVerification: false,
      allowStudentEdit: true,
      published: true,
      fields: [
        field({
          id: "field_institution",
          key: "institution",
          type: "anabin",
          required: true,
          label: text("Tunisian institution", "Établissement tunisien", "المؤسسة التونسية"),
          placeholder: text("Search your university", "Rechercher votre université", "ابحث عن جامعتك"),
        }),
      ],
      rules: universityRules(),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: SEED_STEP_IDS.passport,
      slug: "passport",
      title: text("Passport", "Passeport", "جواز السفر"),
      description: text(
        "Confirm that you have a valid passport.",
        "Confirmez que vous avez un passeport valide.",
        "أكد أن لديك جواز سفر ساري المفعول.",
      ),
      helpUrl: "",
      sortOrder: 2,
      requiresVerification: false,
      allowStudentEdit: true,
      published: true,
      fields: [
        field({
          id: "field_passport",
          key: "hasPassport",
          type: "checkbox",
          required: true,
          label: text("I have a valid passport.", "J'ai un passeport valide.", "لدي جواز سفر ساري المفعول."),
        }),
      ],
      rules: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: SEED_STEP_IDS.financing,
      slug: "financing",
      title: text("Financing", "Financement", "التمويل"),
      description: text(
        "Tell us how your studies in Germany will be financed.",
        "Indiquez comment vos études en Allemagne seront financées.",
        "أخبرنا كيف سيتم تمويل دراستك في ألمانيا.",
      ),
      helpUrl: "",
      sortOrder: 3,
      requiresVerification: false,
      allowStudentEdit: true,
      published: true,
      fields: [
        field({
          id: "field_funding",
          key: "funding",
          type: "radio",
          required: true,
          label: text("How will you finance your studies?", "Comment allez-vous financer vos études ?", "كيف ستمول دراستك؟"),
          options: [
            {
              id: "opt_blocked",
              value: "blocked_account",
              label: text("Blocked account", "Compte bloqué", "حساب مجمد"),
            },
            {
              id: "opt_sponsor",
              value: "sponsorship",
              label: text("A sponsor pays", "Prise en charge", "تكفل"),
            },
          ],
        }),
        field({
          id: "field_sponsor_doc",
          key: "sponsorDocument",
          type: "file",
          required: true,
          label: text("Sponsor document", "Document du garant", "وثيقة الكفيل"),
          help: text(
            "Upload the sponsor document as a PDF or an image. The exact document will be confirmed later.",
            "Téléversez le document du garant en PDF ou en image. Le document exact sera précisé plus tard.",
            "ارفع وثيقة الكفيل بصيغة PDF أو صورة. سيتم تحديد الوثيقة لاحقًا.",
          ),
          showWhen: { key: "funding", value: "sponsorship" },
        }),
      ],
      rules: [
        {
          id: "rule_blocked_account",
          fieldKey: "funding",
          match: "equals",
          value: "blocked_account",
          outcome: "continue",
          message: text(
            "A blocked account does not need admin verification.",
            "Un compte bloqué ne nécessite pas de vérification par l'administration.",
            "الحساب المجمد لا يحتاج إلى تحقق من الإدارة.",
          ),
          linkUrl: "",
          linkLabel: { en: "", fr: "", ar: "" },
          showContact: false,
        },
        {
          id: "rule_sponsorship",
          fieldKey: "funding",
          match: "equals",
          value: "sponsorship",
          outcome: "verify",
          message: text(
            "Your sponsor document is waiting for admin verification.",
            "Le document de votre garant attend la vérification de l'administration.",
            "وثيقة الكفيل بانتظار تحقق الإدارة.",
          ),
          linkUrl: "",
          linkLabel: { en: "", fr: "", ar: "" },
          showContact: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
