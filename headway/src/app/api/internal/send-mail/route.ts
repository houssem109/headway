import { isRelayAuthorized, isSmtpConfigured, sendVerificationMail } from "@/lib/verificationMail";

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

  let body: { to?: unknown; code?: unknown };
  try {
    body = (await request.json()) as { to?: unknown; code?: unknown };
  } catch {
    return Response.json({ sent: false }, { status: 400 });
  }

  const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";

  if (!EMAIL_PATTERN.test(to) || !/^\d{6}$/.test(code)) {
    return Response.json({ sent: false }, { status: 400 });
  }

  try {
    await sendVerificationMail(to, code);
    return Response.json({ sent: true });
  } catch (error) {
    console.error("Mail relay could not send the verification email.", error);
    return Response.json({ sent: false }, { status: 502 });
  }
}
