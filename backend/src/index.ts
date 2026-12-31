import "./config/env.js";
import { startAnabinScheduler } from "./anabin/scheduler.js";
import app from "./app.js";
import {
  env,
  isMailRelayConfigured,
  isMailWebhookConfigured,
  isResendConfigured,
  isSmtpConfigured,
  isSupabaseConfigured,
} from "./config/env.js";
import { ensureDatabase } from "./db/ensureDatabase.js";

async function start() {
  await ensureDatabase();

  app.listen(env.port, "0.0.0.0", () => {
    console.log(`Headaway API running on http://0.0.0.0:${env.port}`);
    void startAnabinScheduler();
    if (!isSupabaseConfigured()) {
      console.log("Supabase keys are missing. Copy backend/.env.example to backend/.env.");
    }
    if (
      !isMailWebhookConfigured() &&
      !isMailRelayConfigured() &&
      !isResendConfigured() &&
      !isSmtpConfigured()
    ) {
      console.log("Email is not configured. Add MAIL_WEBHOOK_URL, MAIL_RELAY_URL, RESEND_API_KEY, or Gmail SMTP settings.");
    } else if (
      process.env.RENDER &&
      !isMailWebhookConfigured() &&
      !isMailRelayConfigured() &&
      !isResendConfigured()
    ) {
      console.log("Render free web services block Gmail SMTP. Set MAIL_WEBHOOK_URL or MAIL_RELAY_URL.");
    }
  });
}

void start();

