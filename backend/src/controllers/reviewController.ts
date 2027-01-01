import type { Request, Response } from "express";
import { requireProfile } from "../middleware/requireAuth.js";
import {
  deleteReview,
  deleteStudentReview,
  listAdminReviews,
  listStudentReviews,
  saveStudentReview,
  setReviewPublished,
} from "../services/reviewService.js";
import { sendError } from "../utils/http.js";

function fail(res: Response, error: unknown) {
  if (error && typeof error === "object" && "code" in error && error.code === "SCHEMA_MISSING") {
    return sendError(res, 503, "SCHEMA_MISSING", "Restart the API after DATABASE_URL is set.");
  }
  console.error("Review request failed.", error instanceof Error ? error.message : error);
  return sendError(res, 500, "FORM_FAILED", "Could not complete this request.");
}

export async function listOwnReviews(req: Request, res: Response) {
  try {
    return res.json(await listStudentReviews(requireProfile(req).id));
  } catch (error) {
    return fail(res, error);
  }
}

export async function saveOwnReview(req: Request, res: Response) {
  try {
    const saved = await saveStudentReview(requireProfile(req), req.body);
    if (!saved) {
      return sendError(res, 400, "VALIDATION", "Choose a rating and write a review.");
    }
    return res.json({ review: saved });
  } catch (error) {
    return fail(res, error);
  }
}

export async function removeOwnReview(req: Request, res: Response) {
  try {
    const removed = await deleteStudentReview(requireProfile(req).id, String(req.params.id || ""));
    if (!removed) {
      return sendError(res, 404, "NOT_FOUND", "This review does not exist.");
    }
    return res.json(removed);
  } catch (error) {
    return fail(res, error);
  }
}

export async function listReviews(_req: Request, res: Response) {
  try {
    return res.json({ reviews: await listAdminReviews() });
  } catch (error) {
    return fail(res, error);
  }
}

export async function updateReview(req: Request, res: Response) {
  try {
    const published = req.body?.published === true;
    return res.json({ review: await setReviewPublished(String(req.params.id || ""), published) });
  } catch (error) {
    return fail(res, error);
  }
}

export async function removeReview(req: Request, res: Response) {
  try {
    return res.json(await deleteReview(String(req.params.id || "")));
  } catch (error) {
    return fail(res, error);
  }
}
