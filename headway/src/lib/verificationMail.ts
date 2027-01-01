import nodemailer from "nodemailer";

function readEnv(name: string) {
  return process.env[name]?.trim() || "";
}

function messageText(code: string) {
  return [
    "Your Headaway verification code is:",
    "",
    code,
    "",
    "Enter this number on the verification page. It expires in 15 minutes.",
    "If you did not ask to create an account, you can ignore this email.",
  ].join("\n");
}

export function isRelayAuthorized(header: string | null) {
  const secret = readEnv("MAIL_RELAY_SECRET");
  if (!secret || !header) {
    return false;
  }

  return header === `Bearer ${secret}`;
}

export function isSmtpConfigured() {
  return Boolean(
    readEnv("SMTP_HOST") &&
      readEnv("SMTP_USER") &&
      readEnv("SMTP_PASS") &&
      readEnv("SMTP_FROM"),
  );
}

function smtpTransport() {
  const smtpPort = Number(readEnv("SMTP_PORT") || 587);
  const port = Number.isFinite(smtpPort) ? smtpPort : 587;

  return nodemailer.createTransport({
    host: readEnv("SMTP_HOST"),
    port,
    secure: readEnv("SMTP_SECURE") === "true" || port === 465,
    auth: {
      user: readEnv("SMTP_USER"),
      pass: readEnv("SMTP_PASS").replace(/\s+/g, ""),
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
  });
}

export async function sendVerificationMail(to: string, code: string) {
  await smtpTransport().sendMail({
    from: readEnv("SMTP_FROM"),
    to,
    subject: "Your Headaway verification code",
    text: messageText(code),
  });
}

export async function sendPlainMail(input: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}) {
  await smtpTransport().sendMail({
    from: readEnv("SMTP_FROM"),
    to: input.to,
    subject: input.subject,
    text: input.text,
    replyTo: input.replyTo || undefined,
  });
}
