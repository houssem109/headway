import "./config/env.js";
import app from "./app.js";
import { env, isSmtpConfigured, isSupabaseConfigured } from "./config/env.js";

app.listen(env.port, "0.0.0.0", () => {
  console.log(`Headaway API running on http://0.0.0.0:${env.port}`);
  if (!isSupabaseConfigured()) {
    console.log("Supabase keys are missing. Copy backend/.env.example to backend/.env.");
  }
  if (!isSmtpConfigured()) {
    console.log("Gmail SMTP is not configured. Add SMTP_USER and SMTP_PASS to backend/.env.");
  }
});
