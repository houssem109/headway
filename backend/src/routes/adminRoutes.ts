import { Router } from "express";
import { getOverview } from "../controllers/adminController.js";
import { getAdminForms, saveProfileForm, saveSteps } from "../controllers/formController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const adminRoutes = Router();
const adminOnly = [requireSupabase, requireAuth, requireRole("admin")] as const;

adminRoutes.get("/overview", ...adminOnly, getOverview);
adminRoutes.get("/forms", ...adminOnly, getAdminForms);
adminRoutes.put("/forms/profile", ...adminOnly, saveProfileForm);
adminRoutes.put("/forms/steps", ...adminOnly, saveSteps);

export default adminRoutes;
