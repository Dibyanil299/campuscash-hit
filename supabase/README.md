# CAMPUSCASH Supabase Setup

1. Create a Supabase project at https://supabase.com
2. Run the SQL migrations in `supabase/migrations/` in order:
   - `001_campuscash_schema.sql`
   - `002_campuscash_rpcs_and_rls.sql`
   - `003_campuscash_storage_and_helpers.sql`
3. Copy `.env.example` to `.env` and fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. (Optional) Enable institutional email verification:
   - Enable Email Confirmations in Supabase Auth -> Providers -> Email
   - Set `VITE_REQUIRE_HIT_EMAIL_VERIFICATION=true` in `.env`
   - Configure `VITE_ALLOWED_INSTITUTION_DOMAINS=hithaldia.ac.in,hithaldia.in`
5. Never expose `SUPABASE_SERVICE_ROLE_KEY` in any frontend `.env` variable.
