import { Router } from "express";
import {
  getAnabinCatalog,
  getAnabinPdfFile,
  getAnabinSyncStatus,
  postAnabinSync,
} from "../controllers/anabinController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const anabinRoutes = Router();
const signedIn = [requireSupabase, requireAuth] as const;
const adminOnly = [requireSupabase, requireAuth, requireRole("admin")] as const;

anabinRoutes.get("/catalog", ...signedIn, getAnabinCatalog);
anabinRoutes.get("/pdf/:type/:anabinId", ...signedIn, getAnabinPdfFile);
anabinRoutes.get("/sync", ...adminOnly, getAnabinSyncStatus);
anabinRoutes.post("/sync", ...adminOnly, postAnabinSync);

export default anabinRoutes;
