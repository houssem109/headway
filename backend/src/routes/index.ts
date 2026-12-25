import { Router } from "express";
import { getHealth } from "../controllers/healthController.js";
import adminRoutes from "./adminRoutes.js";
import anabinRoutes from "./anabinRoutes.js";
import authRoutes from "./authRoutes.js";
import studentRoutes from "./studentRoutes.js";

const routes = Router();

routes.get("/health", getHealth);
routes.use("/auth", authRoutes);
routes.use("/student", studentRoutes);
routes.use("/admin", adminRoutes);
routes.use("/api/anabin", anabinRoutes);

export default routes;
