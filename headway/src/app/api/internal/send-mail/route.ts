import { isRelayAuthorized, isSmtpConfigured, sendPlainMail, sendVerificationMail } from "@/lib/verificationMail";

export const runtime = "nodejs";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  if (!isRelayAuthorized(request.headers.get("authorization"))) {
    return Response.json({ sent: false }, { status: 401 });
  }

  if (!isSmtpConfigured()) {
    console.error("Mail relay SMTP settings are missing.");
    return Response.json({ sent: false }, { status: 500 });
  }

  let body: { to?: unknown; code?: unknown; subject?: unknown; text?: unknown; replyTo?: unknown };
  try {
    body = (await request.json()) as {
      to?: unknown;
      code?: unknown;
      subject?: unknown;
      text?: unknown;
      replyTo?: unknown;
    };
  } catch {
    return Response.json({ sent: false }, { status: 400 });
  }

  const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const replyTo = typeof body.replyTo === "string" ? body.replyTo.trim().toLowerCase() : "";

  if (!EMAIL_PATTERN.test(to)) {
    return Response.json({ sent: false }, { status: 400 });
  }

  try {
    if (/^\d{6}$/.test(code)) {
      await sendVerificationMail(to, code);
      return Response.json({ sent: true });
    }

    if (!subject || subject.length > 180 || !text || text.length > 8000) {
      return Response.json({ sent: false }, { status: 400 });
    }

    await sendPlainMail({
      to,
      subject,
      text,
      replyTo: EMAIL_PATTERN.test(replyTo) ? replyTo : undefined,
    });
    return Response.json({ sent: true });
  } catch (error) {
    console.error("Mail relay could not send the email.", error);
    return Response.json({ sent: false }, { status: 502 });
  }
}
