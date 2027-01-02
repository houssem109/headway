import { Router } from "express";
import {
  forgotPassword,
  login,
  logout,
  me,
  register,
  resendPasswordReset,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireSupabase } from "../middleware/requireSupabase.js";

const authRoutes = Router();

authRoutes.post("/register", requireSupabase, register);
authRoutes.post("/login", requireSupabase, login);
authRoutes.post("/verify-email", requireSupabase, verifyEmail);
authRoutes.post("/resend-verification", requireSupabase, resendVerification);
authRoutes.post("/forgot-password", requireSupabase, forgotPassword);
authRoutes.post("/reset-password", requireSupabase, resetPassword);
authRoutes.post("/resend-reset", requireSupabase, resendPasswordReset);
authRoutes.post("/logout", logout);
authRoutes.get("/me", requireSupabase, requireAuth, me);

export default authRoutes;
