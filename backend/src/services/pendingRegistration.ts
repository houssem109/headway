import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";

const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 45_000;
const MAX_ATTEMPTS = 5;
const storePath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../data/pending-registrations.json",
);

export type PendingMode = "register" | "confirm";

type PendingRecord = {
  email: string;
  passwordEnc: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  mode: PendingMode;
  userId: string;
};

type PendingStore = Record<string, PendingRecord>;

let cache: PendingStore | null = null;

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

function loadStore(): PendingStore {
  if (cache) {
    return cache;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as PendingStore;
    cache = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    cache = {};
  }

  return cache;
}

function saveStore() {
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  fs.writeFileSync(storePath, JSON.stringify(loadStore(), null, 2));
}

function pruneExpired() {
  const store = loadStore();
  const now = Date.now();
  let changed = false;

  for (const [email, record] of Object.entries(store)) {
    if (!record || record.expiresAt <= now) {
      delete store[email];
      changed = true;
    }
  }

  if (changed) {
    saveStore();
  }
}

export function createVerificationCode() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function getPending(email: string) {
  pruneExpired();
  return loadStore()[email] ?? null;
}

export function savePending(input: {
  email: string;
  password: string;
  code: string;
  mode: PendingMode;
  userId?: string;
}) {
  const store = loadStore();
  store[input.email] = {
    email: input.email,
    passwordEnc: encrypt(input.password),
    codeHash: hashCode(input.email, input.code),
    expiresAt: Date.now() + CODE_TTL_MS,
    attempts: 0,
    lastSentAt: 0,
    mode: input.mode,
    userId: input.userId ?? "",
  };
  saveStore();
}

export function markPendingSent(email: string) {
  const record = getPending(email);
  if (!record) {
    return;
  }

  record.lastSentAt = Date.now();
  saveStore();
}

export function pendingCooldownActive(email: string) {
  const record = getPending(email);
  return Boolean(record && record.lastSentAt && Date.now() - record.lastSentAt < RESEND_COOLDOWN_MS);
}

export function readPendingPassword(email: string) {
  const record = getPending(email);
  if (!record) {
    return "";
  }

  try {
    return decrypt(record.passwordEnc);
  } catch {
    return "";
  }
}

export function deletePending(email: string) {
  const store = loadStore();
  if (!store[email]) {
    return;
  }

  delete store[email];
  saveStore();
}

export function checkPendingCode(email: string, code: string): "ok" | "invalid" {
  const record = getPending(email);
  if (!record) {
    return "invalid";
  }

  const expected = Buffer.from(record.codeHash, "hex");
  const actual = Buffer.from(hashCode(email, code), "hex");
  const matches =
    expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (matches) {
    return "ok";
  }

  record.attempts += 1;
  if (record.attempts >= MAX_ATTEMPTS) {
    deletePending(email);
  } else {
    saveStore();
  }

  return "invalid";
}
