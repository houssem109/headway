"use client";

import { FormEvent, useMemo, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError, type AuthUser } from "@/lib/api";
import { countries, dialForCountry } from "@/lib/countries";

type ProfileValues = {
  firstName: string;
  lastName: string;
  birthDate: string;
  country: string;
  phoneCountry: string;
  phone: string;
};

function readValue(extra: Record<string, unknown>, key: string) {
  const value = extra[key];
  return typeof value === "string" ? value : "";
}

export default function StudentProfileForm({
  user,
  onSaved,
  showEmail = false,
}: {
  user: AuthUser;
  onSaved: (user: AuthUser) => void;
  showEmail?: boolean;
}) {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.dashboard.profileForm;
  const initialCountry = readValue(user.extra, "country") || "TN";
  const [values, setValues] = useState<ProfileValues>({
    firstName: readValue(user.extra, "firstName"),
    lastName: readValue(user.extra, "lastName"),
    birthDate: readValue(user.extra, "birthDate"),
    country: initialCountry,
    phoneCountry: readValue(user.extra, "phoneCountry") || initialCountry,
    phone: readValue(user.extra, "phone"),
  });
  const [phoneTouched, setPhoneTouched] = useState(Boolean(readValue(user.extra, "phoneCountry")));
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  const countryOptions = useMemo(
    () =>
      countries.map((country) => (
        <option key={country.code} value={country.code}>
          {country.names[locale]}
        </option>
      )),
    [locale],
  );

  function updateCountry(country: string) {
    setValues((current) => ({
      ...current,
      country,
      phoneCountry: phoneTouched ? current.phoneCountry : country,
    }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setStatus("");

    try {
      const result = await api<{ user: AuthUser }>("/student/profile", {
        method: "PATCH",
        body: JSON.stringify(values),
      });
      onSaved(result.user);
      setStatus(copy.saved);
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(
        dictionary.dashboard.errors[code as keyof typeof dictionary.dashboard.errors] ||
          copy.errors.VALIDATION,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mt-6 grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
      {showEmail ? (
        <label className="block text-sm font-semibold text-ink md:col-span-2">
          {copy.email}
          <input
            type="email"
            value={user.email}
            disabled
            readOnly
            className="mt-2 w-full cursor-not-allowed rounded-2xl border border-line bg-surface-muted px-4 py-3 text-sm font-normal text-muted outline-none"
            autoComplete="email"
          />
        </label>
      ) : null}

      <label className="block text-sm font-semibold text-ink">
        {copy.firstName}
        <input
          required
          value={values.firstName}
          onChange={(event) => setValues((current) => ({ ...current, firstName: event.target.value }))}
          className="mt-2 w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
          autoComplete="given-name"
        />
      </label>

      <label className="block text-sm font-semibold text-ink">
        {copy.lastName}
        <input
          required
          value={values.lastName}
          onChange={(event) => setValues((current) => ({ ...current, lastName: event.target.value }))}
          className="mt-2 w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
          autoComplete="family-name"
        />
      </label>

      <label className="block text-sm font-semibold text-ink">
        {copy.birthDate}
        <input
          required
          type="date"
          value={values.birthDate}
          onChange={(event) => setValues((current) => ({ ...current, birthDate: event.target.value }))}
          className="mt-2 w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
        />
      </label>

      <label className="block text-sm font-semibold text-ink">
        {copy.country}
        <select
          required
          value={values.country}
          onChange={(event) => updateCountry(event.target.value)}
          className="mt-2 w-full rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
        >
          {countryOptions}
        </select>
      </label>

      <label className="block text-sm font-semibold text-ink md:col-span-2">
        {copy.phone}
        <span className="mt-2 grid grid-cols-[140px_1fr] gap-2">
          <select
            required
            value={values.phoneCountry}
            onChange={(event) => {
              setPhoneTouched(true);
              setValues((current) => ({ ...current, phoneCountry: event.target.value }));
            }}
            className="rounded-2xl border border-line bg-page px-3 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
            aria-label={copy.phoneCode}
          >
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.dial} {country.names[locale]}
              </option>
            ))}
          </select>
          <input
            required
            inputMode="tel"
            value={values.phone}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                phone: event.target.value.replace(/[^\d]/g, ""),
              }))
            }
            placeholder={dialForCountry(values.phoneCountry)}
            className="rounded-2xl border border-line bg-page px-4 py-3 text-sm font-normal text-ink outline-none focus:border-highlight"
            autoComplete="tel-national"
          />
        </span>
      </label>

      <div className="md:col-span-2">
        {error ? <p className="mb-3 text-sm text-ink">{error}</p> : null}
        {status ? <p className="mb-3 text-sm text-highlight">{status}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? copy.saving : copy.save}
        </button>
      </div>
    </form>
  );
}
