import { getPrisma, isPrismaEnabled } from "../lib/prisma.js";
import { getAdminClient } from "../lib/supabase.js";
import { isSchemaMissing } from "../utils/http.js";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export type StoredFileMeta = {
  id: string;
  formId: string;
  fieldKey: string;
  fileName: string;
  mimeType: string;
  size: number;
};

type StudentFileRow = {
  id: string;
  student_id: string;
  form_id: string;
  field_key: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  content_base64: string;
};

type CatalogFile = StoredFileMeta & {
  studentId: string;
  contentBase64: string;
};

function cleanFileName(name: string) {
  const base = name.replace(/\\/g, "/").split("/").pop()?.trim() || "upload";
  return base.replace(/[\u0000-\u001f<>:"|?*]/g, "_").slice(0, 180) || "upload";
}

function toMeta(row: {
  id: string;
  formId: string;
  fieldKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): StoredFileMeta {
  return {
    id: row.id,
    formId: row.formId,
    fieldKey: row.fieldKey,
    fileName: row.fileName,
    mimeType: row.mimeType,
    size: row.sizeBytes,
  };
}

function fromSupabaseRow(row: StudentFileRow): StoredFileMeta {
  return {
    id: row.id,
    formId: row.form_id,
    fieldKey: row.field_key,
    fileName: row.file_name,
    mimeType: row.mime_type,
    size: row.size_bytes,
  };
}

function catalogId(fileId: string) {
  return `student-file:${fileId}`;
}

function readCatalogFile(value: unknown): CatalogFile | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const input = value as Record<string, unknown>;
  if (
    typeof input.id !== "string" ||
    typeof input.studentId !== "string" ||
    typeof input.formId !== "string" ||
    typeof input.fieldKey !== "string" ||
    typeof input.fileName !== "string" ||
    typeof input.mimeType !== "string" ||
    typeof input.size !== "number" ||
    typeof input.contentBase64 !== "string"
  ) {
    return null;
  }
  return {
    id: input.id,
    studentId: input.studentId,
    formId: input.formId,
    fieldKey: input.fieldKey,
    fileName: input.fileName,
    mimeType: input.mimeType,
    size: input.size,
    contentBase64: input.contentBase64,
  };
}

async function saveCatalogFile(file: CatalogFile) {
  const admin = getAdminClient();
  const { error } = await admin.from("form_catalog").upsert({
    id: catalogId(file.id),
    catalog: file,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw error;
  }
}

async function readCatalogFileById(fileId: string) {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from("form_catalog")
    .select("catalog")
    .eq("id", catalogId(fileId))
    .maybeSingle();
  if (error) {
    throw error;
  }
  return readCatalogFile(data?.catalog);
}

async function saveStudentFileWithSupabase(input: {
  studentId: string;
  formId: string;
  fieldKey: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}): Promise<StoredFileMeta> {
  const admin = getAdminClient();
  const payload = {
    student_id: input.studentId,
    form_id: input.formId,
    field_key: input.fieldKey,
    file_name: cleanFileName(input.fileName),
    mime_type: input.mimeType || "application/octet-stream",
    size_bytes: input.bytes.length,
    content_base64: input.bytes.toString("base64"),
  };

  const { data, error } = await admin
    .from("student_files")
    .insert(payload)
    .select("id, student_id, form_id, field_key, file_name, mime_type, size_bytes, content_base64")
    .single();

  if (!error && data) {
    return fromSupabaseRow(data as StudentFileRow);
  }

  if (error && !isSchemaMissing(error)) {
    throw error;
  }

  const id = crypto.randomUUID();
  const fallback: CatalogFile = {
    id,
    studentId: input.studentId,
    formId: input.formId,
    fieldKey: input.fieldKey,
    fileName: payload.file_name,
    mimeType: payload.mime_type,
    size: payload.size_bytes,
    contentBase64: payload.content_base64,
  };
  await saveCatalogFile(fallback);
  return {
    id: fallback.id,
    formId: fallback.formId,
    fieldKey: fallback.fieldKey,
    fileName: fallback.fileName,
    mimeType: fallback.mimeType,
    size: fallback.size,
  };
}

export async function saveStudentFile(input: {
  studentId: string;
  formId: string;
  fieldKey: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}): Promise<StoredFileMeta> {
  if (!isPrismaEnabled()) {
    return saveStudentFileWithSupabase(input);
  }

  const row = await getPrisma().studentFile.create({
    data: {
      studentId: input.studentId,
      formId: input.formId,
      fieldKey: input.fieldKey,
      fileName: cleanFileName(input.fileName),
      mimeType: input.mimeType || "application/octet-stream",
      sizeBytes: input.bytes.length,
      contentBase64: input.bytes.toString("base64"),
    },
  });

  return toMeta(row);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function getStudentFile(studentId: string, fileId: string) {
  if (isPrismaEnabled()) {
    if (!isUuid(fileId)) {
      return null;
    }


    const row = await getPrisma().studentFile.findFirst({
      where: { id: fileId, studentId },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      student_id: row.studentId,
      form_id: row.formId,
      field_key: row.fieldKey,
      file_name: row.fileName,
      mime_type: row.mimeType,
      size_bytes: row.sizeBytes,
      content_base64: row.contentBase64,
    };
  }

  const admin = getAdminClient();
  const { data, error } = await admin
    .from("student_files")
    .select("id, student_id, form_id, field_key, file_name, mime_type, size_bytes, content_base64")
    .eq("id", fileId)
    .eq("student_id", studentId)
    .maybeSingle();

  if (!error) {
    return (data as StudentFileRow | null) ?? null;
  }
  if (!isSchemaMissing(error)) {
    throw error;
  }

  const fallback = await readCatalogFileById(fileId);
  if (!fallback || fallback.studentId !== studentId) {
    return null;
  }
  return {
    id: fallback.id,
    student_id: fallback.studentId,
    form_id: fallback.formId,
    field_key: fallback.fieldKey,
    file_name: fallback.fileName,
    mime_type: fallback.mimeType,
    size_bytes: fallback.size,
    content_base64: fallback.contentBase64,
  };
}

export async function listStudentFiles(studentId: string, fileIds: string[]) {
  const ids = [...new Set(fileIds.filter(Boolean))];
  if (ids.length === 0) {
    return [] as StoredFileMeta[];
  }

  if (isPrismaEnabled()) {
    const rows = await getPrisma().studentFile.findMany({
      where: {
        studentId,
        id: { in: ids.filter(isUuid) },
      },
      select: {
        id: true,
        formId: true,
        fieldKey: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
      },
    });

    return rows.map(toMeta);
  }

  const admin = getAdminClient();
  const { data, error } = await admin
    .from("student_files")
    .select("id, student_id, form_id, field_key, file_name, mime_type, size_bytes")
    .eq("student_id", studentId)
    .in("id", ids);

  if (!error) {
    return ((data as Omit<StudentFileRow, "content_base64">[] | null) ?? []).map((row) =>
      fromSupabaseRow({ ...row, content_base64: "" }),
    );
  }
  if (!isSchemaMissing(error)) {
    throw error;
  }

  const files: StoredFileMeta[] = [];
  for (const id of ids) {
    const fallback = await readCatalogFileById(id);
    if (fallback && fallback.studentId === studentId) {
      files.push({
        id: fallback.id,
        formId: fallback.formId,
        fieldKey: fallback.fieldKey,
        fileName: fallback.fileName,
        mimeType: fallback.mimeType,
        size: fallback.size,
      });
    }
  }
  return files;
}
