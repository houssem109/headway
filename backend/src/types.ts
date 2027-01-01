export type UserRole = "student" | "admin";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  extra: Record<string, unknown> | null;
};

export type PublicUser = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  extra: Record<string, unknown>;
  emailVerified: boolean;
  profileComplete: boolean;
};

export type SectionId =
  | "profile"
  | "passport"
  | "studies"
  | "university"
  | "finance"
  | "documents";

export type SectionColumn =
  | "profile_section"
  | "passport_section"
  | "studies_section"
  | "university_section"
  | "finance_section"
  | "documents_section";

export type SectionData = Record<string, string>;

export type StudentDossier = {
  id: string;
  student_id: string;
  status: string;
  profile_section: SectionData | null;
  passport_section: SectionData | null;
  studies_section: SectionData | null;
  university_section: SectionData | null;
  finance_section: SectionData | null;
  documents_section: SectionData | null;
  progress: number;
};

export type ApiErrorCode =
  | "VALIDATION"
  | "INVALID_CREDENTIALS"
  | "EMAIL_TAKEN"
  | "REGISTER_FAILED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "SUPABASE_NOT_CONFIGURED"
  | "SCHEMA_MISSING"
  | "AUTH_FAILED"
  | "DOSSIER_FAILED"
  | "ADMIN_FAILED"
  | "PROFILE_LOOKUP_FAILED"
  | "EMAIL_NOT_VERIFIED"
  | "EMAIL_SEND_FAILED"
  | "CONTACT_LIMIT"
  | "INVALID_CODE"
  | "PROFILE_FAILED"
  | "FORM_FAILED"
  | "FILE_FAILED"
  | "STEP_LOCKED"
  | "ANABIN_UNAVAILABLE"
  | "ANABIN_PDF_FAILED"
  | "ANABIN_RATE_LIMIT"
  | "ANABIN_SYNC_FAILED"
  | "CATALOG_UNAVAILABLE"
  | "CATALOG_FAILED"
  | "NOT_FOUND"
  | "CONFLICT";
