import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID?.trim();
const explicitUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const rawPublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const placeholderPublishableKeys = new Set([
  "",
  "your_supabase_publishable_key",
  "your-anon-key",
  "your_publishable_key",
]);
const publishableKey = rawPublishableKey && !placeholderPublishableKeys.has(rawPublishableKey)
  ? rawPublishableKey
  : "";

const derivedUrl = projectId ? `https://${projectId}.supabase.co` : "";

const normalizeUrl = (value: string) => {
  try {
    return new URL(value).origin;
  } catch {
    return "";
  }
};

const explicitOrigin = normalizeUrl(explicitUrl || "");
const derivedOrigin = normalizeUrl(derivedUrl);

// Favor the URL implied by the active project id when an older explicit URL
// still points at a disabled or replaced Supabase project.
export const supabaseUrl =
  projectId && derivedOrigin && explicitOrigin && explicitOrigin !== derivedOrigin
    ? derivedUrl
    : explicitUrl || derivedUrl;
export const isSupabaseConfigured = Boolean(supabaseUrl && publishableKey);

const missingSupabaseConfigMessage =
  "Missing or invalid Supabase configuration. Set VITE_SUPABASE_URL (or VITE_SUPABASE_PROJECT_ID) and a real VITE_SUPABASE_PUBLISHABLE_KEY in .env.";

const createMissingConfigProxy = () =>
  new Proxy(
    {},
    {
      get() {
        throw new Error(missingSupabaseConfigMessage);
      },
    }
  );

export const supabase = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl, publishableKey as string, {
      auth: {
        storage: localStorage,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : (createMissingConfigProxy() as ReturnType<typeof createClient<Database>>);

export const supabaseConfigError = isSupabaseConfigured ? null : missingSupabaseConfigMessage;
