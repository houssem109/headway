"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError, type AuthUser } from "@/lib/api";

export default function VerifyEmailForm() {
  const { dictionary } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const copy = dictionary.auth;
  const email = useMemo(() => searchParams.get("email")?.trim().toLowerCase() || "", [searchParams]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    setPreviewUrl(sessionStorage.getItem("headaway-mail-preview") || "");
  }, []);

  function messageFor(codeName: string) {
    return copy.errors[codeName as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setStatus("");

    try {
      const result = await api<{ user: AuthUser }>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      });
      router.push(result.user.profileComplete ? "/student" : "/student/onboarding");
      router.refresh();
    } catch (caught) {
      const nextCode = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(messageFor(nextCode));
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    setPending(true);
    setError("");
    setStatus("");

    try {
      const result = await api<{ previewUrl?: string }>("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (result.previewUrl) {
        sessionStorage.setItem("headaway-mail-preview", result.previewUrl);
        setPreviewUrl(result.previewUrl);
      }
      setStatus(copy.codeSent);
    } catch (caught) {
      const nextCode = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(messageFor(nextCode));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-[28px] border border-line bg-surface p-6 shadow-sm md:p-8">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.eyebrow}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink">{copy.verifyTitle}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        {copy.verifySubtitle.replace("{email}", email || copy.email)}
      </p>
      {previewUrl ? (
        <a
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-sm font-semibold text-highlight"
        >
          {copy.openPreviewEmail}
        </a>
      ) : null}

      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <label className="block text-sm font-semibold text-ink">
          {copy.code}
          <input
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className="mt-2 w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal tracking-[0.3em] text-ink outline-none focus:border-highlight"
          />
        </label>

        {error ? <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p> : null}
        {status ? <p className="text-sm text-highlight">{status}</p> : null}

        <button
          type="submit"
          disabled={pending || !email}
          className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? copy.pending : copy.verifyAction}
        </button>
      </form>

      <button
        type="button"
        onClick={resend}
        disabled={pending || !email}
        className="mt-4 text-sm font-semibold text-ink hover:text-highlight disabled:opacity-70"
      >
        {copy.resendCode}
      </button>
    </section>
  );
}
