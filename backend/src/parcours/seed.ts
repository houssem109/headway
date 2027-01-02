import { emptyText, text, type ProcedureStepRecord, type StepField, type StepRule } from "./types.js";

export const DEFAULT_CONTACT_EMAIL = "houssembenjaafar98@gmail.com";
export const DEFAULT_CONTACT_PHONE = "95398928";

export const SEED_STEP_IDS = {
  university: "11111111-1111-4111-8111-111111111111",
  passport: "22222222-2222-4222-8222-222222222222",
  financing: "33333333-3333-4333-8333-333333333333",
  studyProject: "44444444-4444-4444-8444-444444444444",
  documents: "55555555-5555-4555-8555-555555555555",
  profile: "66666666-6666-4666-8666-666666666666",
  anabinFile: "77777777-7777-4777-8777-777777777777",
  legalisation: "88888888-8888-4888-8888-888888888888",
  language: "99999999-9999-4999-8999-999999999999",
  chooseUniversity: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  roadmapFinancing: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  visaOnline: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  tlsAppointment: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  consularPortal: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  visaDeposit: "ffffffff-ffff-4fff-8fff-ffffffffffff",
} as const;

function field(partial: Omit<StepField, "placeholder" | "help" | "options" | "showWhen" | "section" | "fillFrom"> & Partial<StepField>): StepField {
  return {
    placeholder: { en: "", fr: "", ar: "" },
    help: { en: "", fr: "", ar: "" },
    options: [],
    showWhen: null,
    section: { en: "", fr: "", ar: "" },
    fillFrom: "",
    ...partial,
  };
}

function option(id: string, value: string, en: string, fr: string, ar: string) {
  return { id, value, label: text(en, fr, ar) };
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
      statusNote: emptyText(),
      sortOrder: 1,
      track: "verification",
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
      statusNote: emptyText(),
      sortOrder: 2,
      track: "verification",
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
      statusNote: emptyText(),
      sortOrder: 3,
      track: "verification",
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
        field({
          id: "field_health",
          key: "healthInsurance",
          type: "text",
          required: true,
          label: text("Health insurance", "Assurance maladie", "التأمين الصحي"),
        }),
        field({
          id: "field_travel",
          key: "travelInsurance",
          type: "text",
          required: true,
          label: text("Travel insurance", "Assurance voyage", "تأمين السفر"),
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

const personal = text("Personal information", "Informations personnelles", "المعلومات الشخصية");
const contact = text("Contact details", "Coordonnées", "بيانات التواصل");
const academic = text("Academic path", "Parcours académique", "المسار الدراسي");
const languages = text("Language skills", "Compétences linguistiques", "المهارات اللغوية");
const project = text("Study project", "Projet d'études", "المشروع الدراسي");

export function seedProfileStep(now = new Date().toISOString()): ProcedureStepRecord {
  return {
    id: SEED_STEP_IDS.profile,
    slug: "profile",
    title: text("Student profile", "Profil étudiant", "ملف الطالب"),
    description: text(
      "Some answers come from Settings. Complete the empty fields, then submit.",
      "Certaines réponses viennent des paramètres. Complétez les champs vides, puis envoyez.",
      "بعض الإجابات تأتي من الإعدادات. أكمل الحقول الفارغة ثم أرسل.",
    ),
    helpUrl: "",
    statusNote: emptyText(),
    sortOrder: 4,
    track: "verification",
    requiresVerification: false,
    allowStudentEdit: true,
    published: true,
    fields: [
      field({ id: "field_first_name", key: "firstName", type: "text", required: true, section: personal, fillFrom: "firstName", label: text("First name", "Prénom", "الاسم") }),
      field({ id: "field_last_name", key: "lastName", type: "text", required: true, section: personal, fillFrom: "lastName", label: text("Last name", "Nom", "اللقب") }),
      field({ id: "field_birth_date", key: "birthDate", type: "date", required: true, section: personal, fillFrom: "birthDate", label: text("Date of birth", "Date de naissance", "تاريخ الميلاد") }),
      field({ id: "field_birth_place", key: "birthPlace", type: "text", required: true, section: personal, label: text("Place of birth", "Lieu de naissance", "مكان الولادة") }),
      field({ id: "field_country", key: "country", type: "text", required: true, section: personal, fillFrom: "country", label: text("Country", "Pays", "البلد") }),
      field({ id: "field_email", key: "email", type: "text", required: true, section: contact, fillFrom: "email", label: text("Email", "E-mail", "البريد الإلكتروني") }),
      field({ id: "field_phone", key: "phone", type: "text", required: true, section: contact, fillFrom: "phone", label: text("Phone", "Téléphone", "الهاتف") }),
      field({ id: "field_city", key: "city", type: "text", required: true, section: contact, label: text("City", "Ville", "المدينة") }),
      field({ id: "field_address", key: "address", type: "text", required: true, section: contact, label: text("Address", "Adresse", "العنوان") }),
      field({
        id: "field_situation",
        key: "currentSituation",
        type: "select",
        required: true,
        section: academic,
        label: text("Current situation", "Situation actuelle", "الوضعية الحالية"),
        options: [
          option("opt_bac", "bac", "High school student", "Lycéen", "تلميذ ثانوي"),
          option("opt_student", "student", "University student", "Étudiant", "طالب جامعي"),
          option("opt_graduate", "graduate", "Graduate", "Diplômé", "متخرج"),
        ],
      }),
      field({ id: "field_bac", key: "bacSection", type: "text", required: true, section: academic, label: text("Bac section", "Section du bac", "شعبة البكالوريا") }),
      field({ id: "field_bac_year", key: "bacYear", type: "text", required: true, section: academic, label: text("Year and average", "Année et moyenne", "السنة والمعدل") }),
      field({ id: "field_home_uni", key: "homeUniversity", type: "text", required: false, section: academic, label: text("University", "Université", "الجامعة") }),
      field({ id: "field_specialty", key: "specialty", type: "text", required: false, section: academic, label: text("Specialty", "Spécialité", "الاختصاص") }),
      field({ id: "field_study_year", key: "studyYear", type: "text", required: false, section: academic, label: text("Year of study", "Année d'études", "سنة الدراسة") }),
      field({ id: "field_diploma", key: "lastDiploma", type: "text", required: true, section: academic, label: text("Last diploma", "Dernier diplôme", "آخر شهادة") }),
      field({
        id: "field_german",
        key: "germanLevel",
        type: "select",
        required: true,
        section: languages,
        label: text("German", "Allemand", "الألمانية"),
        options: [
          option("opt_de_none", "none", "None", "Aucun", "لا يوجد"),
          option("opt_de_a2", "A2", "A2", "A2", "A2"),
          option("opt_de_b1", "B1", "B1", "B1", "B1"),
          option("opt_de_b2", "B2", "B2", "B2", "B2"),
          option("opt_de_c1", "C1", "C1", "C1", "C1"),
        ],
      }),
      field({
        id: "field_english",
        key: "englishLevel",
        type: "select",
        required: true,
        section: languages,
        label: text("English", "Anglais", "الإنجليزية"),
        options: [
          option("opt_en_none", "none", "None", "Aucun", "لا يوجد"),
          option("opt_en_b1", "B1", "B1", "B1", "B1"),
          option("opt_en_b2", "B2", "B2", "B2", "B2"),
          option("opt_en_c1", "C1", "C1", "C1", "C1"),
        ],
      }),
      field({
        id: "field_certificates",
        key: "certificates",
        type: "file",
        required: false,
        section: languages,
        label: text("Certificates", "Certificats", "الشهادات"),
        help: text(
          "Upload one or more certificate files as PDF or images.",
          "Téléversez un ou plusieurs certificats en PDF ou en image.",
          "ارفع شهادة واحدة أو أكثر بصيغة PDF أو صورة.",
        ),
      }),
      field({ id: "field_program", key: "desiredProgram", type: "text", required: true, section: project, label: text("Desired program", "Formation souhaitée", "التكوين المرغوب") }),
      field({ id: "field_domain", key: "domain", type: "text", required: true, section: project, label: text("Field", "Domaine", "المجال") }),
      field({ id: "field_target_city", key: "targetCity", type: "text", required: true, section: project, label: text("City", "Ville", "المدينة") }),
      field({ id: "field_start", key: "startDate", type: "text", required: true, section: project, label: text("Start date", "Date de départ", "تاريخ الانطلاق") }),
      field({ id: "field_budget", key: "budget", type: "text", required: true, section: project, label: text("Budget", "Budget", "الميزانية") }),
      field({ id: "field_housing", key: "housing", type: "text", required: true, section: project, label: text("Housing", "Logement", "السكن") }),
    ],
    rules: [],
    createdAt: now,
    updatedAt: now,
  };
}

function roadmapConfirmStep(input: {
  id: string;
  slug: string;
  sortOrder: number;
  title: ReturnType<typeof text>;
  description: ReturnType<typeof text>;
  helpUrl?: string;
  statusNote?: ProcedureStepRecord["statusNote"];
  fieldId: string;
  fieldKey: string;
  fieldLabel: ReturnType<typeof text>;
  now: string;
}): ProcedureStepRecord {
  return {
    id: input.id,
    slug: input.slug,
    track: "roadmap",
    title: input.title,
    description: input.description,
    helpUrl: input.helpUrl ?? "",
    statusNote: input.statusNote ?? emptyText(),
    sortOrder: input.sortOrder,
    requiresVerification: false,
    allowStudentEdit: true,
    published: true,
    fields: [
      field({
        id: input.fieldId,
        key: input.fieldKey,
        type: "checkbox",
        required: true,
        label: input.fieldLabel,
      }),
    ],
    rules: [],
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function seedRoadmapSteps(now = new Date().toISOString()): ProcedureStepRecord[] {
  return [
    roadmapConfirmStep({
      id: SEED_STEP_IDS.anabinFile,
      slug: "anabin-file",
      sortOrder: 1,
      title: text("Anabin file", "Fichier Anabin", "ملف أنابين"),
      description: text(
        "Open your Anabin fiches and confirm that your institution file is ready.",
        "Ouvrez vos fiches Anabin et confirmez que votre dossier d'établissement est prêt.",
        "افتح بطاقات أنابين وأكد أن ملف مؤسستك جاهز.",
      ),
      helpUrl: "https://anabin.kmk.org/db/institutionen?land=tun",
      statusNote: emptyText(),
      fieldId: "field_anabin_file_ready",
      fieldKey: "anabinFileReady",
      fieldLabel: text(
        "My Anabin file is ready",
        "Mon fichier Anabin est prêt",
        "ملف أنابين جاهز",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.legalisation,
      slug: "legalisation",
      sortOrder: 2,
      title: text("Legalisation and translation", "Légalisation et traduction", "التصديق والترجمة"),
      description: text(
        "Confirm that your documents are legalised and translated.",
        "Confirmez que vos documents sont légalisés et traduits.",
        "أكد أن وثائقك مصدقة ومترجمة.",
      ),
      fieldId: "field_legalised",
      fieldKey: "documentsLegalised",
      fieldLabel: text(
        "My documents are legalised and translated",
        "Mes documents sont légalisés et traduits",
        "وثائقي مصدقة ومترجمة",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.language,
      slug: "language",
      sortOrder: 3,
      title: text("Language and enrolment", "Langue et inscription", "اللغة والتسجيل"),
      description: text(
        "Confirm that your language documents and enrolment file are ready.",
        "Confirmez que vos documents de langue et votre dossier d'inscription sont prêts.",
        "أكد أن وثائق اللغة وملف التسجيل جاهزان.",
      ),
      fieldId: "field_language_ready",
      fieldKey: "languageReady",
      fieldLabel: text(
        "My language and enrolment documents are ready",
        "Mes documents de langue et d'inscription sont prêts",
        "وثائق اللغة والتسجيل جاهزة",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.chooseUniversity,
      slug: "choose-university",
      sortOrder: 4,
      title: text("Choose your university", "Choisir votre université", "اختر جامعتك"),
      description: text(
        "Choose the German universities you want to apply to, then confirm.",
        "Choisissez les universités allemandes auxquelles vous voulez candidater, puis confirmez.",
        "اختر الجامعات الألمانية التي تريد التقديم إليها ثم أكّد.",
      ),
      fieldId: "field_university_chosen",
      fieldKey: "universityChosen",
      fieldLabel: text(
        "I chose my university",
        "J'ai choisi mon université",
        "اخترت جامعتي",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.roadmapFinancing,
      slug: "roadmap-financing",
      sortOrder: 5,
      title: text("Financing and insurance", "Financement et assurances", "التمويل والتأمين"),
      description: text(
        "Confirm that your financing and insurance documents are ready.",
        "Confirmez que vos documents de financement et d'assurance sont prêts.",
        "أكد أن وثائق التمويل والتأمين جاهزة.",
      ),
      fieldId: "field_roadmap_financing_ready",
      fieldKey: "roadmapFinancingReady",
      fieldLabel: text(
        "My financing and insurance are ready",
        "Mon financement et mes assurances sont prêts",
        "التمويل والتأمين جاهزان",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.visaOnline,
      slug: "visa-online",
      sortOrder: 6,
      title: text("Online visa application", "Demande de visa en ligne", "طلب التأشيرة عبر الإنترنت"),
      description: text(
        "Confirm that you submitted the online visa application.",
        "Confirmez que vous avez envoyé la demande de visa en ligne.",
        "أكد أنك أرسلت طلب التأشيرة عبر الإنترنت.",
      ),
      fieldId: "field_visa_online_ready",
      fieldKey: "visaOnlineReady",
      fieldLabel: text(
        "I submitted the online visa application",
        "J'ai envoyé la demande de visa en ligne",
        "أرسلت طلب التأشيرة عبر الإنترنت",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.tlsAppointment,
      slug: "tls-appointment",
      sortOrder: 7,
      title: text("TLScontact appointment", "Rendez-vous TLScontact", "موعد TLScontact"),
      description: text(
        "Confirm that you booked your TLScontact appointment.",
        "Confirmez que vous avez pris votre rendez-vous TLScontact.",
        "أكد أنك حجزت موعد TLScontact.",
      ),
      fieldId: "field_tls_booked",
      fieldKey: "tlsBooked",
      fieldLabel: text(
        "I booked my TLScontact appointment",
        "J'ai pris mon rendez-vous TLScontact",
        "حجزت موعد TLScontact",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.consularPortal,
      slug: "consular-portal",
      sortOrder: 8,
      title: text("Consular service portal", "Portail du service consulaire", "بوابة الخدمة القنصلية"),
      description: text(
        "Confirm that your file is open on the consular service portal.",
        "Confirmez que votre dossier est ouvert sur le portail du service consulaire.",
        "أكد أن ملفك مفتوح على بوابة الخدمة القنصلية.",
      ),
      fieldId: "field_consular_portal_ready",
      fieldKey: "consularPortalReady",
      fieldLabel: text(
        "My file is open on the consular service portal",
        "Mon dossier est ouvert sur le portail du service consulaire",
        "ملفي مفتوح على بوابة الخدمة القنصلية",
      ),
      now,
    }),
    roadmapConfirmStep({
      id: SEED_STEP_IDS.visaDeposit,
      slug: "visa-deposit",
      sortOrder: 9,
      title: text("Visa deposit and follow-up", "Dépôt et suivi du visa", "إيداع التأشيرة ومتابعتها"),
      description: text(
        "Confirm that you deposited your visa file and that you are following it.",
        "Confirmez que vous avez déposé votre dossier de visa et que vous le suivez.",
        "أكد أنك أودعت ملف التأشيرة وأنك تتابعه.",
      ),
      fieldId: "field_visa_deposited",
      fieldKey: "visaDeposited",
      fieldLabel: text(
        "I deposited my visa file",
        "J'ai déposé mon dossier de visa",
        "أودعت ملف التأشيرة",
      ),
      now,
    }),
  ];
}
