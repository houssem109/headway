import "./config/env.js";
import app from "./app.js";
import { env, isSmtpConfigured, isSupabaseConfigured } from "./config/env.js";

app.listen(env.port, () => {
  console.log(`Headaway API running on http://localhost:${env.port}`);
  if (!isSupabaseConfigured()) {
    console.log("Supabase keys are missing. Copy backend/.env.example to backend/.env.");
  }
  if (!isSmtpConfigured()) {
    console.log("Gmail SMTP is not configured. Add SMTP_USER and SMTP_PASS to backend/.env.");
  }
});
