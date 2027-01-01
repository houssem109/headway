"use client";

import { FormEvent, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";

const SUBJECTS = ["procedure", "university", "passport", "financing", "account", "technical", "other"] as const;

export default function StudentContactForm() {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const contact = copy.contact;
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setStatus("");

    try {
      await api<{ sent: boolean }>("/student/contact", {
        method: "POST",
        body: JSON.stringify({ subject, description }),
      });
      setStatus(contact.sent);
      setDescription("");
      setSubject("");
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(
        code === "VALIDATION"
          ? contact.validation
          : copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 grid gap-4 rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_15px_rgba(35,58,44,0.04)] md:p-6">
      <label className="grid gap-2 text-sm font-semibold text-ink">
        <span>
          {contact.subject}
          <span className="text-[#d0564a]"> *</span>
        </span>
        <select
          required
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          className="min-h-11 rounded-[10px] border border-line bg-page px-3 text-sm font-medium text-ink"
        >
          <option value="">{contact.subjectPlaceholder}</option>
          {SUBJECTS.map((id) => (
            <option key={id} value={id}>
              {contact.subjects[id]}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-sm font-semibold text-ink">
        <span>
          {contact.description}
          <span className="text-[#d0564a]"> *</span>
        </span>
        <textarea
          required
          minLength={10}
          maxLength={2000}
          rows={8}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={contact.descriptionPlaceholder}
          className="rounded-[10px] border border-line bg-page px-3 py-3 text-sm font-medium text-ink"
        />
      </label>

      {error ? <p className="text-sm text-[#9b3a32]">{error}</p> : null}
      {status ? <p className="text-sm font-semibold text-primary">{status}</p> : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-fit items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary disabled:opacity-60"
      >
        {pending ? contact.sending : contact.send}
      </button>
    </form>
  );
}
