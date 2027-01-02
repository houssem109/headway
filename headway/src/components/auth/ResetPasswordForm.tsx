"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError, dashboardPath, type AuthUser } from "@/lib/api";

export default function ResetPasswordForm() {
  const { dictionary } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const copy = dictionary.auth;
  const email = useMemo(() => searchParams.get("email")?.trim().toLowerCase() || "", [searchParams]);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    setError("");
    setStatus("");

    if (password !== confirmPassword) {
      setError(copy.passwordMismatch);
      return;
    }

    setPending(true);

    try {
      const result = await api<{ user?: AuthUser; signedIn?: boolean }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, password }),
      });

      if (!result.user) {
        router.push("/login");
        return;
      }

      const destination =
        result.user.role === "student" && !result.user.profileComplete
          ? "/student/onboarding"
          : dashboardPath(result.user.role);
      router.push(destination);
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
      const result = await api<{ previewUrl?: string }>("/auth/resend-reset", {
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
      <h1 className="mt-3 text-3xl font-bold text-ink">{copy.resetTitle}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        {copy.resetSubtitle.replace("{email}", email || copy.email)}
      </p>
      {previewUrl ? (
        <a
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-sm font-semibold text-highlight"
        >
          {copy.openResetEmail}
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

        <label className="block text-sm font-semibold text-ink">
          {copy.newPassword}
          <span className="relative mt-2 block">
            <input
              required
              type={showPassword ? "text" : "password"}
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-2xl border border-line bg-page px-4 py-3 pe-12 text-sm font-normal text-ink outline-none focus:border-highlight"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? copy.hidePassword : copy.showPassword}
              className="absolute inset-y-0 end-3 flex items-center text-muted hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </span>
        </label>

        <label className="block text-sm font-semibold text-ink">
          {copy.confirmPassword}
          <input
            required
            type={showPassword ? "text" : "password"}
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="mt-2 w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
            autoComplete="new-password"
          />
        </label>

        {error ? <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p> : null}
        {status ? <p className="text-sm text-highlight">{status}</p> : null}

        <button
          type="submit"
          disabled={pending || !email}
          className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? copy.pending : copy.resetAction}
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

      <p className="mt-6 text-sm text-muted">
        <Link href="/login" className="font-semibold text-ink hover:text-highlight">
          {copy.backToLogin}
        </Link>
      </p>
    </section>
  );
}
