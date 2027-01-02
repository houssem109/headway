"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";

export default function ForgotPasswordForm() {
  const { dictionary } = useLanguage();
  const router = useRouter();
  const copy = dictionary.auth;
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function messageFor(code: string) {
    return copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      const result = await api<{ email: string; previewUrl?: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (result.previewUrl) {
        sessionStorage.setItem("headaway-mail-preview", result.previewUrl);
      } else {
        sessionStorage.removeItem("headaway-mail-preview");
      }
      router.push(`/reset-password?email=${encodeURIComponent(result.email || email)}`);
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
      <h1 className="mt-3 text-3xl font-bold text-ink">{copy.forgotTitle}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">{copy.forgotSubtitle}</p>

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

        {error ? (
          <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? copy.pending : copy.forgotAction}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        <Link href="/login" className="font-semibold text-ink hover:text-highlight">
          {copy.backToLogin}
        </Link>
      </p>
    </section>
  );
}
