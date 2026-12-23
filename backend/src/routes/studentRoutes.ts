import { Router } from "express";
import {
  getProfileForm,
  getStudentForms,
  getStudentStep,
  saveDynamicProfile,
  saveStudentStep,
} from "../controllers/formController.js";
import { getDossier, updateDossier } from "../controllers/studentController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const studentRoutes = Router();
const studentOnly = [requireSupabase, requireAuth, requireRole("student")] as const;

studentRoutes.get("/profile-form", ...studentOnly, getProfileForm);
studentRoutes.patch("/profile", ...studentOnly, saveDynamicProfile);
studentRoutes.get("/forms", ...studentOnly, getStudentForms);
studentRoutes.get("/forms/:id", ...studentOnly, getStudentStep);
studentRoutes.put("/forms/:id", ...studentOnly, saveStudentStep);
studentRoutes.get("/dossier", ...studentOnly, getDossier);
studentRoutes.patch("/dossier", ...studentOnly, updateDossier);

export default studentRoutes;
