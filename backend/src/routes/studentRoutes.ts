import { Router, type NextFunction, type Request, type Response } from "express";
import { sendError } from "../utils/http.js";
import { downloadStudentFile, uploadStudentFile } from "../controllers/fileController.js";
import {
  getProfileForm,
  getStudentForms,
  getStudentStep,
  saveDynamicProfile,
  saveStudentStep,
} from "../controllers/formController.js";
import multer from "multer";
import { MAX_FILE_BYTES } from "../services/fileService.js";
import { sendContactMessage } from "../controllers/contactController.js";
import { listOwnReviews, removeOwnReview, saveOwnReview } from "../controllers/reviewController.js";
import { getDossier, updateDossier } from "../controllers/studentController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const studentRoutes = Router();
const studentOnly = [requireSupabase, requireAuth, requireRole("student")] as const;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
});

studentRoutes.post("/contact", ...studentOnly, sendContactMessage);
studentRoutes.get("/reviews", ...studentOnly, listOwnReviews);
studentRoutes.post("/reviews", ...studentOnly, saveOwnReview);
studentRoutes.delete("/reviews/:id", ...studentOnly, removeOwnReview);
studentRoutes.get("/profile-form", ...studentOnly, getProfileForm);
studentRoutes.patch("/profile", ...studentOnly, saveDynamicProfile);
studentRoutes.get("/forms", ...studentOnly, getStudentForms);
studentRoutes.post(
  "/forms/:id/files",
  ...studentOnly,
  (req: Request, res: Response, next: NextFunction) => {
    upload.single("file")(req, res, (error: unknown) => {
      if (error) {
        return sendError(res, 400, "VALIDATION", "The file must be 10 MB or smaller.");
      }
      next();
    });
  },
  uploadStudentFile,
);
studentRoutes.get("/files/:fileId", ...studentOnly, downloadStudentFile);
studentRoutes.get("/forms/:id", ...studentOnly, getStudentStep);
studentRoutes.put("/forms/:id", ...studentOnly, saveStudentStep);
studentRoutes.get("/dossier", ...studentOnly, getDossier);
studentRoutes.patch("/dossier", ...studentOnly, updateDossier);

export default studentRoutes;
