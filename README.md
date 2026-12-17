# CAMPUSCASH | HIT HALDIA

**Your Campus. Your Money. Your Control.**

Personal finance, hostel mess, evening snacks, laundry & essentials, and roommate expense companion built exclusively for students of **Haldia Institute of Technology (HIT), Haldia, West Bengal, India**.

> *Independent student fintech companion built for HIT Haldia students — not officially affiliated with Haldia Institute of Technology.*

## Key Features

- **HIT Haldia Exclusive Onboarding**: Student profile with Roll Number, Department, Academic Year, Current Semester, Hostel info, Profile Photo, and Monthly Pocket Money. Supports configurable institutional email verification (`VITE_REQUIRE_HIT_EMAIL_VERIFICATION`).
- **Financial Dashboard**: Available balance, pocket money, total income, expenses, remaining monthly budget, today's & weekly expenditure, monthly savings, animated budget progress bar, days remaining, projected month-end balance (clearly marked as Estimate), and real-ledger Smart Financial Insights.
- **HIT Hostel Mode (Core)**:
  1. **Hostel Mess Tracker**: Exact separate tracking for Veg Thali, Normal Fish Thali, Special Fish Thali, Chicken Thali — ₹70, Chicken Thali — ₹90, Biryani, and Fried Rice. Editable menu prices with immutable historical purchase snapshots.
  2. **Evening Snacks Tracker**: Quick 10-second entry with suggested snack chips and custom food items; never hardcodes prices.
  3. **Laundry & Hostel Essentials**: Daily, weekly, and monthly tracking for laundry, ironing, toiletries, cleaning supplies, and drinking water.
  4. **Roommate Expense Splitter**: Create/join groups with invite codes, equal or custom splits with exact integer paise validation, balance ledger, "who owes whom" settlement calculation, and member-only access.
  5. **Hostel Financial Analytics**: Separate telemetry for every mess item, total fish, total chicken, combined food (mess + snacks), daily averages, and Recharts visualizations.
- **Full Transaction Ledger & CSV Export**: Search, multi-criteria filter, sort, edit, delete, and RFC 4180 CSV export.
- **Zero-Float ₹ Precision**: All money values use integer minor units (paise) in TypeScript and PostgreSQL (`BIGINT`).
- **Dark & Light Themes + Android PWA**: Installable Progressive Web App with offline shell caching and responsive mobile bottom navigation + collapsible desktop sidebar.

## Setup & Deployment

### 1. Local Development

```bash
npm install
npm run dev
```

### 2. Connect Supabase (PostgreSQL + Auth + RLS)

1. Create a Supabase project.
2. Execute the SQL migrations in `supabase/migrations/` in sequence:
   - `001_campuscash_schema.sql`
   - `002_campuscash_rpcs_and_rls.sql`
   - `003_campuscash_storage_and_helpers.sql`
3. Copy `.env.example` to `.env` and populate `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

### 3. Build & Test

```bash
npm run lint
npm test
npm run build
```

### 4. Deploy to Vercel

`vercel.json` is preconfigured for SPA routing and PWA service-worker headers. Connect the repository to Vercel and add your `VITE_SUPABASE_*` environment variables.
