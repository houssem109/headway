import nodemailer from "nodemailer";
import { env, isResendConfigured, isSmtpConfigured } from "../config/env.js";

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

async function sendWithResend(to: string, code: string): Promise<MailResult> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.resendFrom,
        to: [to],
        subject: "Your Headaway verification code",
        text: messageText(code),
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("Resend could not send the verification email.", response.status, detail);
      return { sent: false, previewUrl: "" };
    }

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Resend could not send the verification email.", error);
    return { sent: false, previewUrl: "" };
  }
}

async function sendWithSmtp(to: string, code: string): Promise<MailResult> {
  try {
    const transport = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass.replace(/\s+/g, ""),
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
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

export async function sendConfirmationEmail(to: string, code: string): Promise<MailResult> {
  if (isResendConfigured()) {
    return sendWithResend(to, code);
  }

  if (!isSmtpConfigured()) {
    console.error("No email provider is configured. Add Resend or Gmail SMTP settings.");
    return { sent: false, previewUrl: "" };
  }

  if (process.env.RENDER) {
    console.error("Gmail SMTP is blocked on Render free web services. Set RESEND_API_KEY.");
    return { sent: false, previewUrl: "" };
  }

  return sendWithSmtp(to, code);
}
