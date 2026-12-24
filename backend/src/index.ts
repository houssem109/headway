import "./config/env.js";
import app from "./app.js";
import { env, isResendConfigured, isSmtpConfigured, isSupabaseConfigured } from "./config/env.js";

app.listen(env.port, "0.0.0.0", () => {
  console.log(`Headaway API running on http://0.0.0.0:${env.port}`);
  if (!isSupabaseConfigured()) {
    console.log("Supabase keys are missing. Copy backend/.env.example to backend/.env.");
  }
  if (!isResendConfigured() && !isSmtpConfigured()) {
    console.log("Email is not configured. Add RESEND_API_KEY or Gmail SMTP settings.");
  } else if (process.env.RENDER && !isResendConfigured()) {
    console.log("Render free web services block Gmail SMTP. Set RESEND_API_KEY to send verification emails.");
  }
});
