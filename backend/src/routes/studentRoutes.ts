import { Router } from "express";
import { getDossier, updateDossier, updateProfile } from "../controllers/studentController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const studentRoutes = Router();

studentRoutes.patch("/profile", requireSupabase, requireAuth, requireRole("student"), updateProfile);
studentRoutes.get("/dossier", requireSupabase, requireAuth, requireRole("student"), getDossier);
studentRoutes.patch("/dossier", requireSupabase, requireAuth, requireRole("student"), updateDossier);

export default studentRoutes;
