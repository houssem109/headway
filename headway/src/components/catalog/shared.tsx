"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { ApiError } from "@/lib/api";
import { initials } from "@/lib/catalog";

export function useCatalogCopy() {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.catalog;
  const errorText = (error: unknown) => {
    const code = error instanceof ApiError ? error.code : "REQUEST_FAILED";
    return copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED;
  };
  const fieldError = (code: string | undefined) =>
    code ? copy.fieldErrors[code as keyof typeof copy.fieldErrors] || copy.fieldErrors.invalid : "";
  return { locale, copy, errorText, fieldError };
}

export function UniversityLogo({ name, src }: { name: string; src: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="uc-logo" src={src} alt="" loading="lazy" />;
  }
  return (
    <span className="uc-logo uc-fallback" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Modal({
  label,
  onClose,
  className,
  children,
}: {
  label: string;
  onClose: () => void;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
