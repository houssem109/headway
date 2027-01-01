"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import type { ClientReview } from "@/lib/reviews";

export default function AdminReviews() {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const reviewsCopy = copy.reviews;
  const [reviews, setReviews] = useState<ClientReview[]>([]);
  const [error, setError] = useState("");

  function load() {
    api<{ reviews: ClientReview[] }>("/admin/reviews")
      .then((result) => setReviews(result.reviews))
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function setPublished(id: string, published: boolean) {
    await api(`/admin/reviews/${id}`, { method: "PATCH", body: JSON.stringify({ published }) });
    load();
  }

  async function remove(id: string) {
    if (!window.confirm(reviewsCopy.deleteConfirm)) return;
    await api(`/admin/reviews/${id}`, { method: "DELETE" });
    load();
  }

  if (error) {
    return <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p>;
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-[2rem] font-bold tracking-[-0.04em] text-ink">{reviewsCopy.adminTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{reviewsCopy.adminText}</p>
      <div className="mt-6 grid gap-3">
        {reviews.length === 0 ? <p className="text-sm text-muted">{reviewsCopy.empty}</p> : null}
        {reviews.map((review) => (
          <article key={review.id} className="rounded-[20px] border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold text-ink">{review.studentName || reviewsCopy.student}</p>
              <p className="text-sm text-muted">
                {review.rating}/5 · {review.published ? reviewsCopy.published : reviewsCopy.hidden}
              </p>
            </div>
            <p className="mt-2 text-sm leading-6 text-ink">{review.comment}</p>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                className="text-sm font-semibold text-primary"
                onClick={() => void setPublished(review.id, !review.published)}
              >
                {review.published ? reviewsCopy.hide : reviewsCopy.publish}
              </button>
              <button type="button" className="text-sm font-semibold text-primary" onClick={() => void remove(review.id)}>
                {reviewsCopy.delete}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
