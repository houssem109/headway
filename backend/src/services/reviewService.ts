import { getPrisma, isPrismaEnabled } from "../lib/prisma.js";
import type { Profile } from "../types.js";

export type ReviewRecord = {
  id: string;
  studentId: string;
  studentName: string;
  rating: number;
  comment: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

function readReview(row: {
  id: string;
  studentId: string;
  studentName: string;
  rating: number;
  comment: string;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}): ReviewRecord {
  return {
    id: row.id,
    studentId: row.studentId,
    studentName: row.studentName,
    rating: row.rating,
    comment: row.comment,
    published: row.published,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function requirePrisma() {
  if (!isPrismaEnabled()) {
    throw Object.assign(new Error("SCHEMA_MISSING"), { code: "SCHEMA_MISSING", status: 503 });
  }
  return getPrisma();
}

export function readReviewInput(body: unknown): { rating: number; comment: string } | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const input = body as { rating?: unknown; comment?: unknown };
  const rating = typeof input.rating === "number" ? input.rating : Number(input.rating);
  const comment = typeof input.comment === "string" ? input.comment.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 10 || comment.length > 800) {
    return null;
  }
  return { rating, comment };
}

export async function listPublishedReviews() {
  const rows = await requirePrisma().clientReview.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return rows.map(readReview);
}

export async function listStudentReviews(studentId: string) {
  const prisma = requirePrisma();
  const [published, mine] = await Promise.all([
    prisma.clientReview.findMany({ where: { published: true }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.clientReview.findMany({ where: { studentId }, orderBy: { createdAt: "desc" } }),
  ]);
  return { reviews: published.map(readReview), mine: mine.map(readReview) };
}

export async function saveStudentReview(profile: Profile, body: unknown) {
  const input = readReviewInput(body);
  if (!input) {
    return null;
  }
  const row = await requirePrisma().clientReview.create({
    data: {
      studentId: profile.id,
      studentName: profile.full_name.trim() || "Student",
      rating: input.rating,
      comment: input.comment,
      published: true,
    },
  });
  return readReview(row);
}

export async function deleteStudentReview(studentId: string, id: string) {
  const prisma = requirePrisma();
  const row = await prisma.clientReview.findFirst({ where: { id, studentId } });
  if (!row) {
    return null;
  }
  await prisma.clientReview.delete({ where: { id } });
  return { ok: true };
}

export async function listAdminReviews() {
  const rows = await requirePrisma().clientReview.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map(readReview);
}

export async function setReviewPublished(id: string, published: boolean) {
  const row = await requirePrisma().clientReview.update({
    where: { id },
    data: { published },
  });
  return readReview(row);
}

export async function deleteReview(id: string) {
  await requirePrisma().clientReview.delete({ where: { id } });
  return { ok: true };
}
