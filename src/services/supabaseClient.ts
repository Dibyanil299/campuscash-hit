import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-id') &&
  !supabaseAnonKey.includes('your-supabase-anon-key');

export const requireHitEmailVerification =
  (import.meta.env.VITE_REQUIRE_HIT_EMAIL_VERIFICATION as string | undefined) === 'true';

export const allowedInstitutionDomains = (
  (import.meta.env.VITE_ALLOWED_INSTITUTION_DOMAINS as string | undefined) ?? 'hithaldia.ac.in,hithaldia.in'
)
  .split(',')
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
