-- ============================================================================
-- CAMPUSCASH | HIT HALDIA — Core PostgreSQL Schema (Migration 001)
-- Exclusive personal finance & hostel expense system for HIT Haldia students.
-- All monetary amounts are stored strictly in integer minor units (paise: ₹1 = 100 paise).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Student Profiles (strictly HIT Haldia)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  student_id_roll TEXT NOT NULL CHECK (char_length(trim(student_id_roll)) >= 3),
  department TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  current_semester INTEGER NOT NULL CHECK (current_semester BETWEEN 1 AND 10),
  hostel_info TEXT,
  avatar_url TEXT,
  monthly_pocket_money_paise BIGINT NOT NULL DEFAULT 0 CHECK (monthly_pocket_money_paise >= 0),
  theme_preference TEXT NOT NULL DEFAULT 'dark' CHECK (theme_preference IN ('dark', 'light')),
  institutional_verified BOOLEAN NOT NULL DEFAULT FALSE,
  notification_preferences JSONB NOT NULL DEFAULT '{
    "low_balance": true,
    "budget_limit": true,
    "high_spending": true,
    "recurring_due": true,
    "savings_milestone": true,
    "low_balance_threshold_paise": 50000
  }'::jsonb,
  privacy_settings JSONB NOT NULL DEFAULT '{
    "hide_balances_on_home": false,
    "mask_student_roll": true
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Expense Categories
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_name TEXT NOT NULL CHECK (group_name IN ('FOOD', 'HOSTEL', 'ACADEMICS', 'PERSONAL', 'INCOME')),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'receipt',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug)
);

-- 3. Food Items (Mess catalog with completely separate Fish & Chicken variants)
CREATE TABLE IF NOT EXISTS public.food_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module TEXT NOT NULL CHECK (module IN ('mess', 'snack')),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  category_group TEXT NOT NULL CHECK (category_group IN ('VEG', 'EGG', 'FISH', 'CHICKEN', 'BIRYANI', 'FRIED_RICE', 'SNACK')),
  default_price_paise BIGINT CHECK (default_price_paise IS NULL OR default_price_paise >= 0),
  current_price_paise BIGINT CHECK (current_price_paise IS NULL OR current_price_paise >= 0),
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, module, slug)
);

-- 4. Unified Transactions Ledger
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income', 'transfer', 'settlement')),
  category_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL,
  category_group TEXT NOT NULL CHECK (category_group IN ('FOOD', 'HOSTEL', 'ACADEMICS', 'PERSONAL', 'INCOME', 'TRANSFER', 'SETTLEMENT')),
  description TEXT NOT NULL CHECK (char_length(trim(description)) >= 1),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payment_method TEXT NOT NULL DEFAULT 'UPI' CHECK (payment_method IN ('UPI', 'Cash', 'Debit Card', 'Bank Transfer', 'Wallet')),
  notes TEXT,
  receipt_url TEXT,
  source_module TEXT NOT NULL DEFAULT 'general' CHECK (source_module IN ('general', 'mess', 'snack', 'hostel', 'split', 'income')),
  source_record_id UUID,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, idempotency_key)
);

-- 5. Income Records
CREATE TABLE IF NOT EXISTS public.income_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('parents', 'scholarship', 'part_time', 'freelancing', 'other', 'transfer')),
  title TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  received_date DATE NOT NULL DEFAULT CURRENT_DATE,
  account_name TEXT NOT NULL DEFAULT 'Primary UPI',
  is_internal_transfer BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Hostel Mess Purchases (Stores immutable historical price snapshots!)
CREATE TABLE IF NOT EXISTS public.mess_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  food_item_id UUID REFERENCES public.food_items(id) ON DELETE SET NULL,
  item_slug TEXT NOT NULL,
  item_name_snapshot TEXT NOT NULL,
  unit_price_paise_snapshot BIGINT NOT NULL CHECK (unit_price_paise_snapshot > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_paise BIGINT NOT NULL GENERATED ALWAYS AS (unit_price_paise_snapshot * quantity) STORED,
  meal_time TEXT NOT NULL DEFAULT 'lunch' CHECK (meal_time IN ('breakfast', 'lunch', 'dinner', 'other')),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Evening Snacks Purchases (Manual price entry, never hardcoded!)
CREATE TABLE IF NOT EXISTS public.snack_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  food_name TEXT NOT NULL CHECK (char_length(trim(food_name)) >= 1),
  unit_price_paise_snapshot BIGINT NOT NULL CHECK (unit_price_paise_snapshot > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_paise BIGINT NOT NULL GENERATED ALWAYS AS (unit_price_paise_snapshot * quantity) STORED,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Laundry & Hostel Essentials
CREATE TABLE IF NOT EXISTS public.hostel_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN (
    'Laundry', 'Ironing', 'Shampoo', 'Soap', 'Toothpaste',
    'Detergent', 'Cleaning Supplies', 'Drinking Water', 'Other Essentials'
  )),
  custom_name TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Budgets
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL CHECK (month_key ~ '^\d{4}-\d{2}$'),
  category_slug TEXT NOT NULL,
  category_label TEXT NOT NULL,
  limit_paise BIGINT NOT NULL CHECK (limit_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, month_key, category_slug)
);

-- 10. Savings Goals
CREATE TABLE IF NOT EXISTS public.savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  target_amount_paise BIGINT NOT NULL CHECK (target_amount_paise > 0),
  current_amount_paise BIGINT NOT NULL DEFAULT 0 CHECK (current_amount_paise >= 0),
  target_date DATE,
  category_icon TEXT NOT NULL DEFAULT 'target',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Roommate Groups
CREATE TABLE IF NOT EXISTS public.roommate_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  hostel_room TEXT,
  invite_code TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(4), 'hex'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Group Members
CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.roommate_groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  roll_number TEXT,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Shared Expenses
CREATE TABLE IF NOT EXISTS public.shared_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.roommate_groups(id) ON DELETE CASCADE,
  paid_by_member_id UUID NOT NULL REFERENCES public.group_members(id) ON DELETE RESTRICT,
  created_by_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  total_amount_paise BIGINT NOT NULL CHECK (total_amount_paise > 0),
  split_mode TEXT NOT NULL CHECK (split_mode IN ('equal', 'custom')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Expense Splits
CREATE TABLE IF NOT EXISTS public.expense_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shared_expense_id UUID NOT NULL REFERENCES public.shared_expenses(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.group_members(id) ON DELETE CASCADE,
  share_amount_paise BIGINT NOT NULL CHECK (share_amount_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shared_expense_id, member_id)
);

-- 15. Settlements
CREATE TABLE IF NOT EXISTS public.settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.roommate_groups(id) ON DELETE CASCADE,
  from_member_id UUID NOT NULL REFERENCES public.group_members(id) ON DELETE RESTRICT,
  to_member_id UUID NOT NULL REFERENCES public.group_members(id) ON DELETE RESTRICT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  settled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  created_by_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (from_member_id <> to_member_id)
);

-- 16. Recurring Expenses
CREATE TABLE IF NOT EXISTS public.recurring_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category_name TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  cadence TEXT NOT NULL CHECK (cadence IN ('weekly', 'monthly')),
  next_due_date DATE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('low_balance', 'budget_limit', 'high_spending', 'recurring_due', 'savings_milestone')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast analytical & timeline queries
CREATE INDEX IF NOT EXISTS idx_transactions_user_occurred ON public.transactions (user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_category ON public.transactions (user_id, category_name);
CREATE INDEX IF NOT EXISTS idx_mess_purchases_user_date ON public.mess_purchases (user_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_mess_purchases_slug ON public.mess_purchases (user_id, item_slug);
CREATE INDEX IF NOT EXISTS idx_snack_purchases_user_date ON public.snack_purchases (user_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_hostel_expenses_user_date ON public.hostel_expenses (user_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_income_records_user_date ON public.income_records (user_id, received_date DESC);
CREATE INDEX IF NOT EXISTS idx_budgets_user_month ON public.budgets (user_id, month_key);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON public.group_members (group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON public.group_members (user_id);
CREATE INDEX IF NOT EXISTS idx_shared_expenses_group ON public.shared_expenses (group_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_settlements_group ON public.settlements (group_id, settled_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);
