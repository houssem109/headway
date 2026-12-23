import { Router } from "express";
import { getOverview } from "../controllers/adminController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const adminRoutes = Router();

adminRoutes.get("/overview", requireSupabase, requireAuth, requireRole("admin"), getOverview);

export default adminRoutes;
