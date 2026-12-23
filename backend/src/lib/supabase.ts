import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, isSupabaseConfigured } from "../config/env.js";

function requireConfig() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }

  return {
    url: env.supabaseUrl,
    anonKey: env.supabaseAnonKey,
    serviceRoleKey: env.supabaseServiceRoleKey,
  };
}

export function getAnonClient(): SupabaseClient {
  const config = requireConfig();

  return createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getAdminClient(): SupabaseClient {
  const config = requireConfig();

  return createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
