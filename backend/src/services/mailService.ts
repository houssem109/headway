import nodemailer from "nodemailer";
import { env, isSmtpConfigured } from "../config/env.js";

type MailResult = {
  sent: boolean;
  previewUrl: string;
};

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

export function readMailPreview(_email: string) {
  return "";
}

export async function sendConfirmationEmail(to: string, code: string): Promise<MailResult> {
  if (!isSmtpConfigured()) {
    console.error("Nodemailer is missing Gmail SMTP settings.");
    return { sent: false, previewUrl: "" };
  }

  try {
    const transport = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass.replace(/\s+/g, ""),
      },
    });

    await transport.sendMail({
      from: env.smtpFrom,
      to,
      subject: "Your Headaway verification code",
      text: messageText(code),
    });

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Nodemailer could not send the verification email.", error);
    return { sent: false, previewUrl: "" };
  }
}
