import { getPrisma, isPrismaEnabled } from "../lib/prisma.js";
import { DEFAULT_CONTACT_EMAIL } from "../parcours/seed.js";
import type { Profile } from "../types.js";
import { sendMail } from "./mailService.js";

export const CONTACT_SUBJECTS = [
  "procedure",
  "university",
  "passport",
  "financing",
  "account",
  "technical",
  "other",
] as const;

export type ContactSubject = (typeof CONTACT_SUBJECTS)[number];

const SUBJECT_LABELS: Record<ContactSubject, string> = {
  procedure: "Study path",
  university: "University",
  passport: "Passport",
  financing: "Financing",
  account: "Account",
  technical: "Technical problem",
  other: "Other",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_DESCRIPTION = 10;
const MAX_DESCRIPTION = 2000;
const MAX_SENDS_PER_HOUR = 5;
const recentSends = new Map<string, number[]>();

export function isContactSubject(value: string): value is ContactSubject {
  return (CONTACT_SUBJECTS as readonly string[]).includes(value);
}

export function readContactInput(body: unknown): { subject: ContactSubject; description: string } | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const input = body as { subject?: unknown; description?: unknown };
  const subject = typeof input.subject === "string" ? input.subject.trim() : "";
  const description = typeof input.description === "string" ? input.description.replace(/\r\n/g, "\n").trim() : "";

  if (!isContactSubject(subject) || description.length < MIN_DESCRIPTION || description.length > MAX_DESCRIPTION) {
    return null;
  }

  return { subject, description };
}

function tooManySends(studentId: string) {
  const now = Date.now();
  const recent = (recentSends.get(studentId) || []).filter((stamp) => now - stamp < 60 * 60 * 1000);
  recentSends.set(studentId, recent);
  return recent.length >= MAX_SENDS_PER_HOUR;
}

function rememberSend(studentId: string) {
  const recent = recentSends.get(studentId) || [];
  recent.push(Date.now());
  recentSends.set(studentId, recent);
}

export async function readAdminContactEmail() {
  if (!isPrismaEnabled()) {
    return DEFAULT_CONTACT_EMAIL;
  }

  try {
    const row = await getPrisma().procedureSetting.findUnique({ where: { id: "default" } });
    const email = row?.contactEmail?.trim().toLowerCase() || "";
    return EMAIL_PATTERN.test(email) ? email : DEFAULT_CONTACT_EMAIL;
  } catch (error) {
    console.error("Could not read the admin contact email.", error);
    return DEFAULT_CONTACT_EMAIL;
  }
}

export async function sendStudentContact(profile: Profile, body: unknown) {
  const input = readContactInput(body);
  if (!input) {
    return { ok: false as const, status: 400, code: "VALIDATION" as const, message: "Choose a subject and write a description." };
  }

  if (tooManySends(profile.id)) {
    return { ok: false as const, status: 429, code: "CONTACT_LIMIT" as const, message: "Wait before sending another message." };
  }

  const to = await readAdminContactEmail();
  const studentName = profile.full_name.trim() || "Student";
  const studentEmail = profile.email.trim().toLowerCase();
  const subjectLabel = SUBJECT_LABELS[input.subject];
  const text = [
    "A student sent a message from Headaway.",
    "",
    `Student: ${studentName}`,
    `Email: ${studentEmail}`,
    `Subject: ${subjectLabel}`,
    "",
    "Description:",
    input.description,
    "",
    "Reply to this email to answer the student.",
  ].join("\n");

  const mail = {
    to,
    subject: `Headaway: ${subjectLabel} — ${studentName}`,
    text,
    ...(EMAIL_PATTERN.test(studentEmail) ? { replyTo: studentEmail } : {}),
  };
  const result = await sendMail(mail);

  if (!result.sent) {
    return { ok: false as const, status: 502, code: "EMAIL_SEND_FAILED" as const, message: "Could not send the message." };
  }

  rememberSend(profile.id);
  return { ok: true as const, sent: true, to };
}
