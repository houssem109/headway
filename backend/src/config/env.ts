import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveDatabaseUrls } from "./databaseUrl.js";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

dotenv.config({ path: path.join(backendRoot, ".env") });

function normalizeSupabaseUrl(value: string | undefined): string {
  return (value ?? "")
    .trim()
    .replace(/^https:https:\/\//i, "https://")
    .replace(/\/$/, "");
}

function readEnv(name: string): string {
  return process.env[name]?.trim() || "";
}

const smtpPort = Number(process.env.SMTP_PORT || 587);

export const env = {
  port: Number(process.env.PORT || 4000),
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:3000",
  supabaseUrl: normalizeSupabaseUrl(process.env.SUPABASE_URL),
  supabaseAnonKey: readEnv("SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: readEnv("SUPABASE_SERVICE_ROLE_KEY"),
  smtpHost: readEnv("SMTP_HOST"),
  smtpPort: Number.isFinite(smtpPort) ? smtpPort : 587,
  smtpSecure: readEnv("SMTP_SECURE") === "true" || smtpPort === 465,
  smtpUser: readEnv("SMTP_USER"),
  smtpPass: readEnv("SMTP_PASS"),
  smtpFrom: readEnv("SMTP_FROM"),
  resendApiKey: readEnv("RESEND_API_KEY"),
  resendFrom: readEnv("RESEND_FROM") || "Headaway <beth.t@resend.dev>",
  mailRelayUrl: readEnv("MAIL_RELAY_URL"),
  mailRelaySecret: readEnv("MAIL_RELAY_SECRET"),
  mailWebhookUrl: readEnv("MAIL_WEBHOOK_URL"),
  mailWebhookSecret: readEnv("MAIL_WEBHOOK_SECRET"),
  anabinSyncCron: readEnv("ANABIN_SYNC_CRON") || "0 4 * * *",
  ...resolveDatabaseUrls(process.env),
  isProduction: process.env.NODE_ENV === "production",
};

export function isSmtpConfigured(): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass && env.smtpFrom);
}

export function isResendConfigured(): boolean {
  return Boolean(env.resendApiKey && env.resendFrom);
}

export function isMailRelayConfigured(): boolean {
  return Boolean(env.mailRelayUrl && env.mailRelaySecret);
}

export function isMailWebhookConfigured(): boolean {
  return Boolean(env.mailWebhookUrl && env.mailWebhookSecret);
}

export function isSupabaseConfigured(): boolean {
  return Boolean(env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey);
}

export function isDatabaseConfigured(): boolean {
  return Boolean(env.databaseUrl);
}
