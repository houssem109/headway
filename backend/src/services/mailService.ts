import nodemailer from "nodemailer";
import {
  env,
  isMailRelayConfigured,
  isMailWebhookConfigured,
  isResendConfigured,
  isSmtpConfigured,
} from "../config/env.js";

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

async function readJson(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text) as { sent?: boolean };
  } catch {
    return {};
  }
}

async function postJson(url: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
}

async function sendWithWebhook(to: string, code: string): Promise<MailResult> {
  try {
    const payload = {
      secret: env.mailWebhookSecret,
      to,
      code,
    };

    let response = await postJson(env.mailWebhookUrl, payload);
    const location = response.headers.get("location");

    if (response.status >= 300 && response.status < 400 && location) {
      response = await fetch(location, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });
    }

    const result = await readJson(response);
    if (!response.ok || result.sent !== true) {
      console.error("Mail webhook could not send the verification email.", response.status);
      return { sent: false, previewUrl: "" };
    }

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Mail webhook could not send the verification email.", error);
    return { sent: false, previewUrl: "" };
  }
}

async function sendWithRelay(to: string, code: string): Promise<MailResult> {
  try {
    const response = await postJson(
      env.mailRelayUrl,
      { to, code },
      { Authorization: `Bearer ${env.mailRelaySecret}` },
    );
    const result = await readJson(response);

    if (!response.ok || result.sent !== true) {
      console.error("Mail relay could not send the verification email.", response.status);
      return { sent: false, previewUrl: "" };
    }

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Mail relay could not send the verification email.", error);
    return { sent: false, previewUrl: "" };
  }
}

function smtpTransport() {
  return nodemailer.createTransport({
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
}

async function sendWithSmtp(to: string, code: string): Promise<MailResult> {
  try {
    await smtpTransport().sendMail({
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

export type OutgoingMail = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
};

async function sendMailWithWebhook(mail: OutgoingMail): Promise<MailResult> {
  try {
    let response = await postJson(env.mailWebhookUrl, {
      secret: env.mailWebhookSecret,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      replyTo: mail.replyTo || "",
    });
    const location = response.headers.get("location");

    if (response.status >= 300 && response.status < 400 && location) {
      response = await fetch(location, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });
    }

    const result = await readJson(response);
    if (!response.ok || result.sent !== true) {
      console.error("Mail webhook could not send the contact email.", response.status);
      return { sent: false, previewUrl: "" };
    }

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Mail webhook could not send the contact email.", error);
    return { sent: false, previewUrl: "" };
  }
}

async function sendMailWithRelay(mail: OutgoingMail): Promise<MailResult> {
  try {
    const response = await postJson(
      env.mailRelayUrl,
      {
        to: mail.to,
        subject: mail.subject,
        text: mail.text,
        replyTo: mail.replyTo || "",
      },
      { Authorization: `Bearer ${env.mailRelaySecret}` },
    );
    const result = await readJson(response);

    if (!response.ok || result.sent !== true) {
      console.error("Mail relay could not send the contact email.", response.status);
      return { sent: false, previewUrl: "" };
    }

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Mail relay could not send the contact email.", error);
    return { sent: false, previewUrl: "" };
  }
}

async function sendMailWithResend(mail: OutgoingMail): Promise<MailResult> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.resendFrom,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        reply_to: mail.replyTo || undefined,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("Resend could not send the contact email.", response.status, detail);
      return { sent: false, previewUrl: "" };
    }

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Resend could not send the contact email.", error);
    return { sent: false, previewUrl: "" };
  }
}

async function sendMailWithSmtp(mail: OutgoingMail): Promise<MailResult> {
  try {
    await smtpTransport().sendMail({
      from: env.smtpFrom,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      replyTo: mail.replyTo,
    });

    return { sent: true, previewUrl: "" };
  } catch (error) {
    console.error("Nodemailer could not send the contact email.", error);
    return { sent: false, previewUrl: "" };
  }
}

export async function sendMail(mail: OutgoingMail): Promise<MailResult> {
  if (isMailWebhookConfigured()) {
    const webhook = await sendMailWithWebhook(mail);
    if (webhook.sent) {
      return webhook;
    }
  }

  if (isMailRelayConfigured()) {
    const relay = await sendMailWithRelay(mail);
    if (relay.sent) {
      return relay;
    }
  }

  if (isSmtpConfigured() && !process.env.RENDER) {
    const smtp = await sendMailWithSmtp(mail);
    if (smtp.sent) {
      return smtp;
    }
  }

  if (isResendConfigured()) {
    const resend = await sendMailWithResend(mail);
    if (resend.sent) {
      return resend;
    }
  }

  if (process.env.RENDER) {
    console.error("Gmail SMTP is blocked on Render free web services. Set MAIL_WEBHOOK_URL or MAIL_RELAY_URL.");
  } else if (!isSmtpConfigured()) {
    console.error("No email provider is configured. Add a mail webhook, relay, Resend, or Gmail SMTP settings.");
  }

  return { sent: false, previewUrl: "" };
}

export async function sendPasswordResetEmail(to: string, code: string): Promise<MailResult> {
  const sent = await sendMail({
    to,
    subject: "Your Headaway password reset code",
    text: [
      "Your Headaway password reset code is:",
      "",
      code,
      "",
      "Enter this number on the reset password page. It expires in 15 minutes.",
      "If you did not ask to reset your password, you can ignore this email.",
    ].join("\n"),
  });

  if (sent.sent) {
    return sent;
  }

  return sendConfirmationEmail(to, code);
}

export async function sendConfirmationEmail(to: string, code: string): Promise<MailResult> {
  if (isMailWebhookConfigured()) {
    const webhook = await sendWithWebhook(to, code);
    if (webhook.sent) {
      return webhook;
    }
  }

  if (isMailRelayConfigured()) {
    const relay = await sendWithRelay(to, code);
    if (relay.sent) {
      return relay;
    }
  }

  if (isResendConfigured()) {
    const resend = await sendWithResend(to, code);
    if (resend.sent) {
      return resend;
    }
  }

  if (!isSmtpConfigured()) {
    console.error("No email provider is configured. Add a mail webhook, relay, Resend, or Gmail SMTP settings.");
    return { sent: false, previewUrl: "" };
  }

  if (process.env.RENDER) {
    console.error("Gmail SMTP is blocked on Render free web services. Set MAIL_WEBHOOK_URL or MAIL_RELAY_URL.");
    return { sent: false, previewUrl: "" };
  }

  return sendWithSmtp(to, code);
}
