import type { User } from "@supabase/supabase-js";
import type { Profile } from "./types.js";

declare global {
  namespace Express {
    interface Request {
      user?: User;
      profile?: Profile;
    }
  }
}

export {};
