"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError, dashboardPath, type AuthUser } from "@/lib/api";

type AuthMode = "login" | "register";

const errorKeys = [
  "VALIDATION",
  "INVALID_CREDENTIALS",
  "EMAIL_TAKEN",
  "EMAIL_NOT_VERIFIED",
  "EMAIL_SEND_FAILED",
  "INVALID_CODE",
  "SUPABASE_NOT_CONFIGURED",
  "SCHEMA_MISSING",
  "REGISTER_FAILED",
  "AUTH_FAILED",
  "REQUEST_FAILED",
] as const;

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const { dictionary } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const copy = dictionary.auth;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const title = mode === "login" ? copy.loginTitle : copy.registerTitle;
  const subtitle = mode === "login" ? copy.loginSubtitle : copy.registerSubtitle;

  const nextPath = useMemo(() => searchParams.get("next"), [searchParams]);

  function messageFor(code: string) {
    if (errorKeys.includes(code as (typeof errorKeys)[number])) {
      return copy.errors[code as (typeof errorKeys)[number]];
    }

    return copy.errors.REQUEST_FAILED;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      if (mode === "register") {
        const result = await api<{
          needsVerification: boolean;
          email: string;
          previewUrl?: string;
        }>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        if (result.previewUrl) {
          sessionStorage.setItem("headaway-mail-preview", result.previewUrl);
        } else {
          sessionStorage.removeItem("headaway-mail-preview");
        }
        router.push(`/verify-email?email=${encodeURIComponent(result.email)}`);
        return;
      }

      const result = await api<{ user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      const fallback =
        result.user.role === "student" && !result.user.profileComplete
          ? "/student/onboarding"
          : dashboardPath(result.user.role);
      const destination =
        nextPath &&
        ((result.user.role === "admin" && nextPath.startsWith("/admin")) ||
          (result.user.role === "student" &&
            result.user.profileComplete &&
            nextPath.startsWith("/student")))
          ? nextPath
          : fallback;

      router.push(destination);
      router.refresh();
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      if (code === "EMAIL_NOT_VERIFIED") {
        const pendingEmail =
          caught instanceof ApiError && caught.email ? caught.email : email;
        if (caught instanceof ApiError && caught.previewUrl) {
          sessionStorage.setItem("headaway-mail-preview", caught.previewUrl);
        }
        router.push(`/verify-email?email=${encodeURIComponent(pendingEmail)}`);
        return;
      }
      setError(messageFor(code));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-[28px] border border-line bg-surface p-6 shadow-sm md:p-8">
      <p className="text-xs font-semibold tracking-[0.18em] text-highlight uppercase">
        {copy.eyebrow}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-ink">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">{subtitle}</p>

      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <label className="block text-sm font-semibold text-ink">
          {copy.email}
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
            autoComplete="email"
          />
        </label>

        <label className="block text-sm font-semibold text-ink">
          {copy.password}
          <span className="relative mt-2 block">
            <input
              required
              type={showPassword ? "text" : "password"}
              minLength={mode === "register" ? 8 : 1}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight ${
                mode === "register" ? "pe-12" : ""
              }`}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
            {mode === "register" ? (
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                className="absolute inset-y-0 end-3 flex items-center text-muted hover:text-ink"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            ) : null}
          </span>
        </label>
        {mode === "login" ? (
          <p className="-mt-2 text-end">
            <Link
              href="/forgot-password"
              className="text-sm font-semibold text-ink hover:text-highlight"
            >
              {copy.forgotPassword}
            </Link>
          </p>
        ) : null}

        {error ? (
          <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? copy.pending : mode === "login" ? copy.loginAction : copy.registerAction}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        {mode === "login" ? copy.noAccount : copy.hasAccount}{" "}
        <Link
          href={mode === "login" ? "/register" : "/login"}
          className="font-semibold text-ink hover:text-highlight"
        >
          {mode === "login" ? copy.registerAction : copy.loginAction}
        </Link>
      </p>

      {mode === "register" ? (
        <p className="mt-4 text-xs leading-5 text-muted">{copy.adminNote}</p>
      ) : null}
    </section>
  );
}
