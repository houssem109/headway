import crypto from "node:crypto";
import { env } from "../config/env.js";
import { getPrisma, isPrismaEnabled } from "../lib/prisma.js";

const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 45_000;
const MAX_ATTEMPTS = 5;

export type PendingMode = "register" | "confirm" | "reset";

export type PendingRecord = {
  email: string;
  passwordEnc: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  mode: PendingMode;
  userId: string;
};

const memoryStore = new Map<string, PendingRecord>();

function secretKey() {
  return crypto.scryptSync(env.supabaseServiceRoleKey || "headaway-dev", "headaway-pending", 32);
}

function encrypt(value: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", secretKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

function decrypt(payload: string) {
  const buffer = Buffer.from(payload, "base64");
  const iv = buffer.subarray(0, 12);
  const tag = buffer.subarray(12, 28);
  const encrypted = buffer.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", secretKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

function hashCode(email: string, code: string) {
  return crypto.createHmac("sha256", secretKey()).update(`${email}:${code}`).digest("hex");
}

function asRecord(row: {
  email: string;
  passwordEnc: string;
  codeHash: string;
  expiresAt: bigint;
  attempts: number;
  lastSentAt: bigint;
  mode: string;
  userId: string;
}): PendingRecord | null {
  if (row.mode !== "register" && row.mode !== "confirm" && row.mode !== "reset") {
    return null;
  }

  return {
    email: row.email,
    passwordEnc: row.passwordEnc,
    codeHash: row.codeHash,
    expiresAt: Number(row.expiresAt),
    attempts: row.attempts,
    lastSentAt: Number(row.lastSentAt),
    mode: row.mode,
    userId: row.userId,
  };
}

async function pruneExpired() {
  const now = Date.now();

  if (!isPrismaEnabled()) {
    for (const [email, record] of memoryStore) {
      if (record.expiresAt <= now) {
        memoryStore.delete(email);
      }
    }
    return;
  }

  await getPrisma().pendingRegistration.deleteMany({
    where: { expiresAt: { lte: BigInt(now) } },
  });
}

async function readRecord(email: string): Promise<PendingRecord | null> {
  await pruneExpired();

  if (!isPrismaEnabled()) {
    return memoryStore.get(email) ?? null;
  }

  const row = await getPrisma().pendingRegistration.findUnique({ where: { email } });
  return row ? asRecord(row) : null;
}

async function writeRecord(record: PendingRecord) {
  if (!isPrismaEnabled()) {
    memoryStore.set(record.email, record);
    return;
  }

  await getPrisma().pendingRegistration.upsert({
    where: { email: record.email },
    create: {
      email: record.email,
      passwordEnc: record.passwordEnc,
      codeHash: record.codeHash,
      expiresAt: BigInt(record.expiresAt),
      attempts: record.attempts,
      lastSentAt: BigInt(record.lastSentAt),
      mode: record.mode,
      userId: record.userId,
    },
    update: {
      passwordEnc: record.passwordEnc,
      codeHash: record.codeHash,
      expiresAt: BigInt(record.expiresAt),
      attempts: record.attempts,
      lastSentAt: BigInt(record.lastSentAt),
      mode: record.mode,
      userId: record.userId,
    },
  });
}

export function createVerificationCode() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export async function getPending(email: string) {
  return readRecord(email);
}

export async function savePending(input: {
  email: string;
  password: string;
  code: string;
  mode: PendingMode;
  userId?: string;
}) {
  await writeRecord({
    email: input.email,
    passwordEnc: encrypt(input.password),
    codeHash: hashCode(input.email, input.code),
    expiresAt: Date.now() + CODE_TTL_MS,
    attempts: 0,
    lastSentAt: 0,
    mode: input.mode,
    userId: input.userId ?? "",
  });
}

export async function markPendingSent(email: string) {
  const record = await getPending(email);
  if (!record) {
    return;
  }

  record.lastSentAt = Date.now();
  await writeRecord(record);
}

export async function pendingCooldownActive(email: string) {
  const record = await getPending(email);
  return Boolean(record && record.lastSentAt && Date.now() - record.lastSentAt < RESEND_COOLDOWN_MS);
}

export async function readPendingPassword(email: string) {
  const record = await getPending(email);
  if (!record) {
    return "";
  }

  try {
    return decrypt(record.passwordEnc);
  } catch {
    return "";
  }
}

export async function deletePending(email: string) {
  if (!isPrismaEnabled()) {
    memoryStore.delete(email);
    return;
  }

  await getPrisma().pendingRegistration.deleteMany({ where: { email } });
}

export async function checkPendingCode(email: string, code: string): Promise<"ok" | "invalid"> {
  const record = await getPending(email);
  if (!record || record.attempts >= MAX_ATTEMPTS) {
    return "invalid";
  }

  const expected = Buffer.from(record.codeHash, "hex");
  const actual = Buffer.from(hashCode(email, code), "hex");
  const matches =
    expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (matches) {
    return "ok";
  }

  if (isPrismaEnabled()) {
    // Count in the database so parallel guesses cannot skip the limit.
    const prisma = getPrisma();
    await prisma.pendingRegistration.updateMany({
      where: { email },
      data: { attempts: { increment: 1 } },
    });
    await prisma.pendingRegistration.deleteMany({
      where: { email, attempts: { gte: MAX_ATTEMPTS } },
    });
    return "invalid";
  }

  record.attempts += 1;
  if (record.attempts >= MAX_ATTEMPTS) {
    await deletePending(email);
  } else {
    await writeRecord(record);
  }

  return "invalid";
}
