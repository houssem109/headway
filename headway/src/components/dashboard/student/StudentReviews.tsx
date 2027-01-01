"use client";

import { Star } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import type { ClientReview } from "@/lib/reviews";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating}/5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} className={`h-4 w-4 ${value <= rating ? "fill-highlight text-highlight" : "text-muted"}`} />
      ))}
    </span>
  );
}

export default function StudentReviews({ compact = false }: { compact?: boolean }) {
  const { dictionary } = useLanguage();
  const copy = dictionary.dashboard;
  const reviewsCopy = copy.reviews;
  const [reviews, setReviews] = useState<ClientReview[]>([]);
  const [mine, setMine] = useState<ClientReview[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  function load() {
    return api<{ reviews: ClientReview[]; mine: ClientReview[] }>("/student/reviews")
      .then((result) => {
        setReviews(result.reviews);
        setMine(result.mine || []);
      })
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }

  useEffect(() => {
    load();
    // The first load fills the published reviews and the student's own reviews.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setStatus("");
    try {
      const result = await api<{ review: ClientReview }>("/student/reviews", {
        method: "POST",
        body: JSON.stringify({ rating, comment }),
      });
      setMine((current) => [result.review, ...current.filter((item) => item.id !== result.review.id)]);
      setReviews((current) => [result.review, ...current.filter((item) => item.id !== result.review.id)]);
      setRating(5);
      setComment("");
      setStatus(reviewsCopy.saved);
      await load();
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(
        code === "VALIDATION"
          ? reviewsCopy.validation
          : copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED,
      );
    } finally {
      setPending(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(reviewsCopy.deleteConfirm)) return;
    setError("");
    setStatus("");
    try {
      await api(`/student/reviews/${id}`, { method: "DELETE" });
      setMine((current) => current.filter((item) => item.id !== id));
      setReviews((current) => current.filter((item) => item.id !== id));
      await load();
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
      setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
    }
  }

  return (
    <section className={compact ? "" : "mt-6"}>
      {compact ? null : (
        <>
          <h1 className="text-[2rem] font-bold tracking-[-0.04em] text-ink">{reviewsCopy.title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{reviewsCopy.text}</p>
        </>
      )}

      {compact ? (
        <h2 className="text-lg font-bold text-ink">{reviewsCopy.dashboardTitle}</h2>
      ) : (
        <>
          <form onSubmit={onSubmit} className="mt-6 rounded-[20px] border border-line bg-surface p-5">
            <p className="text-sm font-semibold text-ink">{reviewsCopy.write}</p>
            <div className="mt-3 flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  className="rounded-lg p-1"
                  aria-label={`${value}`}
                >
                  <Star className={`h-6 w-6 ${value <= rating ? "fill-highlight text-highlight" : "text-muted"}`} />
                </button>
              ))}
            </div>
            <label className="mt-4 block text-sm font-semibold text-ink">
              {reviewsCopy.comment}
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={4}
                className="mt-2 w-full rounded-[10px] border border-line bg-page px-3 py-2 text-sm font-normal text-ink outline-none focus:border-highlight"
                placeholder={reviewsCopy.commentPlaceholder}
              />
            </label>
            {error ? <p className="mt-3 text-sm text-ink">{error}</p> : null}
            {status ? <p className="mt-3 text-sm text-ink">{status}</p> : null}
            <button
              type="submit"
              disabled={pending}
              className="mt-4 inline-flex min-h-10 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
            >
              {pending ? reviewsCopy.saving : reviewsCopy.send}
            </button>
          </form>

          <div className="mt-6">
            <h2 className="text-lg font-bold text-ink">{reviewsCopy.yours}</h2>
            <div className="mt-3 grid gap-3">
              {mine.length === 0 ? <p className="text-sm text-muted">{reviewsCopy.emptyYours}</p> : null}
              {mine.map((review) => (
                <article key={review.id} className="rounded-[20px] border border-line bg-surface p-4">
                  <div className="flex items-center justify-between gap-3">
                    <Stars rating={review.rating} />
                    <button type="button" className="text-sm font-semibold text-primary" onClick={() => void remove(review.id)}>
                      {reviewsCopy.delete}
                    </button>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-ink">{review.comment}</p>
                </article>
              ))}
            </div>
          </div>
        </>
      )}

      <div className={compact ? "mt-4 grid gap-3" : "mt-6 grid gap-3"}>
        {compact ? null : <h2 className="text-lg font-bold text-ink">{reviewsCopy.dashboardTitle}</h2>}
        {reviews.length === 0 ? <p className="text-sm text-muted">{reviewsCopy.empty}</p> : null}
        {reviews.slice(0, compact ? 4 : reviews.length).map((review) => (
          <article key={review.id} className="rounded-[20px] border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold text-ink">{review.studentName || reviewsCopy.student}</p>
              <Stars rating={review.rating} />
            </div>
            <p className="mt-2 text-sm leading-6 text-ink">{review.comment}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
