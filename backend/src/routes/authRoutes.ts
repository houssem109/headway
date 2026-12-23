import { Router } from "express";
import {
  login,
  logout,
  me,
  register,
  resendVerification,
  verifyEmail,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const authRoutes = Router();

authRoutes.post("/register", requireSupabase, register);
authRoutes.post("/login", requireSupabase, login);
authRoutes.post("/verify-email", requireSupabase, verifyEmail);
authRoutes.post("/resend-verification", requireSupabase, resendVerification);
authRoutes.post("/logout", logout);
authRoutes.get("/me", requireSupabase, requireAuth, me);

export default authRoutes;
