import { Router } from "express";
import { getHealth } from "../controllers/healthController.js";
import adminRoutes from "./adminRoutes.js";
import anabinRoutes from "./anabinRoutes.js";
import authRoutes from "./authRoutes.js";
import studentRoutes from "./studentRoutes.js";

import { createPrismaStore } from "../catalog/prismaStore.js";
import { createCatalogRoutes } from "../catalog/routes.js";
import type { CatalogStore } from "../catalog/store.js";
import { getPrisma, isPrismaEnabled } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireSupabase } from "../middleware/requireSupabase.js";
import { createPrismaStore as createParcoursPrismaStore } from "../parcours/prismaStore.js";
import { createParcoursRoutes } from "../parcours/routes.js";
import type { ParcoursStore } from "../parcours/store.js";

let catalogStore: CatalogStore | null = null;
const catalog = createCatalogRoutes({
  getStore: () => (isPrismaEnabled() ? (catalogStore ??= createPrismaStore(getPrisma())) : null),
  authenticate: [requireSupabase, requireAuth],
});

let parcoursStore: ParcoursStore | null = null;
const parcours = createParcoursRoutes({
  getStore: () => (isPrismaEnabled() ? (parcoursStore ??= createParcoursPrismaStore(getPrisma())) : null),
  authenticate: [requireSupabase, requireAuth],
});

const routes = Router();

routes.get("/health", getHealth);
routes.use("/auth", authRoutes);
routes.use("/api/catalog", catalog.publicRoutes);
routes.use("/student/choices", catalog.studentRoutes);
routes.use("/admin/catalog", catalog.adminRoutes);
routes.use("/student/parcours", parcours.studentRoutes);
routes.use("/admin/parcours", parcours.adminRoutes);
routes.use("/student", studentRoutes);
routes.use("/admin", adminRoutes);
routes.use("/api/anabin", anabinRoutes);

export default routes;
