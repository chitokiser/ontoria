// ONETORIA — Supabase Client Initialization
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { supabaseConfig } from "./supabase-config.js";

const isConfigured =
  Boolean(supabaseConfig.url) &&
  Boolean(supabaseConfig.anonKey) &&
  !supabaseConfig.url.includes("YOUR_SUPABASE_") &&
  !supabaseConfig.anonKey.includes("YOUR_SUPABASE_");

const supabase = isConfigured
  ? createClient(supabaseConfig.url, supabaseConfig.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

export { supabase, isConfigured };
