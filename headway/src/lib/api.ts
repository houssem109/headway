export type UserRole = "student" | "admin";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  extra: Record<string, unknown>;
  emailVerified: boolean;
  profileComplete: boolean;
};

export type StudentDossier = {
  id: string;
  student_id: string;
  status: string;
  profile_section: Record<string, string>;
  passport_section: Record<string, string>;
  studies_section: Record<string, string>;
  university_section: Record<string, string>;
  finance_section: Record<string, string>;
  documents_section: Record<string, string>;
  progress: number;
};

export class ApiError extends Error {
  code: string;
  status: number;
  email?: string;
  previewUrl?: string;
  fields: Record<string, string>;

  constructor(
    code: string,
    status: number,
    email?: string,
    previewUrl?: string,
    fields?: Record<string, string>,
  ) {
    super(code);
    this.code = code;
    this.status = status;
    this.email = email;
    this.previewUrl = previewUrl;
    this.fields = fields ?? {};
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/backend${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.code || "REQUEST_FAILED",
      response.status,
      data.email,
      data.previewUrl,
      data.fields,
    );
  }

  return data as T;
}

export async function uploadFile<T>(path: string, body: FormData): Promise<T> {
  const response = await fetch(`/backend${path}`, {
    method: "POST",
    credentials: "include",
    body,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.code || "REQUEST_FAILED",
      response.status,
      data.email,
      data.previewUrl,
      data.fields,
    );
  }

  return data as T;
}

export function dashboardPath(role: UserRole) {
  return role === "admin" ? "/admin" : "/student";
}
