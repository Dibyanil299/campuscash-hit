-- ============================================================================
-- CAMPUSCASH | HIT HALDIA — Backward-Compatible Feature Addition (Migration 006)
-- Adds: User roles, Custom multi-item meals, Admin mess operational status,
--       Tomorrow meal cancellations, Hostel leave calendar, and Missed-meal fines.
-- Preserves all existing tables and data.
-- ============================================================================

-- 1. Add backward-compatible role column on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('student', 'admin'));

-- 2. Extend mess_purchases for evening_snacks meal_time & multi-item custom meals
ALTER TABLE public.mess_purchases
  ADD COLUMN IF NOT EXISTS custom_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_custom BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.mess_purchases
  DROP CONSTRAINT IF EXISTS mess_purchases_meal_time_check;
ALTER TABLE public.mess_purchases
  ADD CONSTRAINT mess_purchases_meal_time_check
  CHECK (meal_time IN ('breakfast', 'lunch', 'evening_snacks', 'dinner', 'other'));

-- 3. Extend transactions source_module to include 'fine'
ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_source_module_check;
ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_source_module_check
  CHECK (source_module IN ('general', 'mess', 'snack', 'hostel', 'split', 'income', 'fine'));

-- 4. HIT Mess Operational Settings (Admin controlled)
CREATE TABLE IF NOT EXISTS public.mess_operational_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  breakfast_status TEXT NOT NULL DEFAULT 'running' CHECK (breakfast_status IN ('running', 'permanently_cancelled')),
  evening_snacks_status TEXT NOT NULL DEFAULT 'running' CHECK (evening_snacks_status IN ('running', 'permanently_cancelled')),
  breakfast_start_time TEXT NOT NULL DEFAULT '07:30',
  breakfast_deadline_time TEXT NOT NULL DEFAULT '10:00',
  lunch_start_time TEXT NOT NULL DEFAULT '12:00',
  lunch_deadline_time TEXT NOT NULL DEFAULT '14:30',
  evening_snacks_start_time TEXT NOT NULL DEFAULT '16:30',
  evening_snacks_deadline_time TEXT NOT NULL DEFAULT '18:30',
  dinner_start_time TEXT NOT NULL DEFAULT '19:30',
  dinner_deadline_time TEXT NOT NULL DEFAULT '22:00',
  cancellation_deadline_time TEXT NOT NULL DEFAULT '22:00',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.mess_operational_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 5. Tomorrow's Meal Cancellations
CREATE TABLE IF NOT EXISTS public.meal_cancellations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'evening_snacks', 'dinner')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reverted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, meal_date, meal_type)
);

-- 6. Hostel Leave Calendar
CREATE TABLE IF NOT EXISTS public.hostel_leaves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  student_roll TEXT NOT NULL,
  departure_date DATE NOT NULL,
  departure_time TEXT NOT NULL,
  return_date DATE NOT NULL,
  return_time TEXT NOT NULL,
  reason TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  admin_note TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Automatic Missed-Meal Fines (unique constraint prevents duplicate fines)
CREATE TABLE IF NOT EXISTS public.missed_meal_fines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'evening_snacks', 'dinner')),
  amount_paise BIGINT NOT NULL CHECK (amount_paise IN (2000, 3500)),
  reason TEXT NOT NULL DEFAULT 'Missed meal after reporting deadline',
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, meal_date, meal_type)
);

CREATE INDEX IF NOT EXISTS idx_meal_cancellations_user_date ON public.meal_cancellations (user_id, meal_date);
CREATE INDEX IF NOT EXISTS idx_hostel_leaves_user_dates ON public.hostel_leaves (user_id, departure_date, return_date);
CREATE INDEX IF NOT EXISTS idx_hostel_leaves_status ON public.hostel_leaves (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_missed_meal_fines_user_date ON public.missed_meal_fines (user_id, meal_date DESC);

-- Helper: Check if caller is an administrator
CREATE OR REPLACE FUNCTION public.is_mess_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  );
$$;

-- RLS Policies
ALTER TABLE public.mess_operational_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missed_meal_fines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mess_settings_read_auth" ON public.mess_operational_settings;
CREATE POLICY "mess_settings_read_auth" ON public.mess_operational_settings
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "mess_settings_admin_update" ON public.mess_operational_settings;
CREATE POLICY "mess_settings_admin_update" ON public.mess_operational_settings
  FOR UPDATE TO authenticated
  USING (public.is_mess_admin())
  WITH CHECK (public.is_mess_admin());

DROP POLICY IF EXISTS "meal_cancellations_owner_all" ON public.meal_cancellations;
CREATE POLICY "meal_cancellations_owner_all" ON public.meal_cancellations
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "hostel_leaves_owner_or_admin_select" ON public.hostel_leaves;
CREATE POLICY "hostel_leaves_owner_or_admin_select" ON public.hostel_leaves
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_mess_admin());

DROP POLICY IF EXISTS "hostel_leaves_owner_insert" ON public.hostel_leaves;
CREATE POLICY "hostel_leaves_owner_insert" ON public.hostel_leaves
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "hostel_leaves_owner_or_admin_update" ON public.hostel_leaves;
CREATE POLICY "hostel_leaves_owner_or_admin_update" ON public.hostel_leaves
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_mess_admin())
  WITH CHECK ((SELECT auth.uid()) = user_id OR public.is_mess_admin());

DROP POLICY IF EXISTS "missed_meal_fines_owner_all" ON public.missed_meal_fines;
CREATE POLICY "missed_meal_fines_owner_all" ON public.missed_meal_fines
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Atomic RPC for custom multi-item hostel mess entry
CREATE OR REPLACE FUNCTION public.record_custom_mess_purchase(
  p_meal_time TEXT,
  p_purchased_at TIMESTAMPTZ,
  p_custom_items JSONB,
  p_notes TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'UPI'
)
RETURNS public.mess_purchases
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_tx_id UUID;
  v_mess public.mess_purchases;
  v_total BIGINT := 0;
  v_item JSONB;
  v_summary TEXT := '';
  v_count INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_meal_time NOT IN ('breakfast', 'lunch', 'evening_snacks', 'dinner', 'other') THEN
    RAISE EXCEPTION 'Invalid meal time';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_custom_items) LOOP
    IF COALESCE((v_item->>'price_paise')::BIGINT, 0) <= 0 OR COALESCE((v_item->>'quantity')::INTEGER, 1) <= 0 THEN
      RAISE EXCEPTION 'Each food item must have positive price and quantity';
    END IF;
    v_total := v_total + ((v_item->>'price_paise')::BIGINT * COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_count := v_count + 1;
    v_summary := CASE WHEN v_summary = '' THEN (v_item->>'name') ELSE v_summary || ', ' || (v_item->>'name') END;
  END LOOP;

  IF v_count = 0 OR v_total <= 0 THEN
    RAISE EXCEPTION 'At least one food item is required';
  END IF;

  INSERT INTO public.transactions (
    user_id, type, category_name, category_group, description,
    amount_paise, occurred_at, payment_method, notes, source_module
  ) VALUES (
    v_uid, 'expense', 'Hostel Mess', 'FOOD',
    initcap(replace(p_meal_time, '_', ' ')) || ': ' || v_summary,
    v_total, p_purchased_at, p_payment_method, p_notes, 'mess'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.mess_purchases (
    user_id, food_item_id, item_slug, item_name_snapshot,
    unit_price_paise_snapshot, quantity, meal_time, purchased_at, notes,
    transaction_id, custom_items, is_custom
  ) VALUES (
    v_uid, NULL, 'custom_' || p_meal_time, v_summary,
    v_total, 1, p_meal_time, p_purchased_at, p_notes,
    v_tx_id, p_custom_items, TRUE
  )
  RETURNING * INTO v_mess;

  UPDATE public.transactions SET source_record_id = v_mess.id WHERE id = v_tx_id;
  RETURN v_mess;
END;
$$;

-- Atomic RPC for idempotent missed-meal fine creation
CREATE OR REPLACE FUNCTION public.record_missed_meal_fine(
  p_meal_date DATE,
  p_meal_type TEXT,
  p_amount_paise BIGINT,
  p_reason TEXT DEFAULT 'Missed meal after reporting deadline'
)
RETURNS public.missed_meal_fines
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_existing public.missed_meal_fines;
  v_tx_id UUID;
  v_fine public.missed_meal_fines;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT * INTO v_existing
  FROM public.missed_meal_fines
  WHERE user_id = v_uid AND meal_date = p_meal_date AND meal_type = p_meal_type;

  IF FOUND THEN
    RETURN v_existing;
  END IF;

  INSERT INTO public.transactions (
    user_id, type, category_name, category_group, description,
    amount_paise, occurred_at, payment_method, notes, source_module
  ) VALUES (
    v_uid, 'expense', 'Missed-Meal Fine', 'HOSTEL',
    'Missed ' || initcap(replace(p_meal_type, '_', ' ')) || ' Fine (' || p_meal_date::text || ')',
    p_amount_paise, (p_meal_date::text || 'T23:59:00Z')::timestamptz, 'Wallet', p_reason, 'fine'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.missed_meal_fines (
    user_id, meal_date, meal_type, amount_paise, reason, transaction_id
  ) VALUES (
    v_uid, p_meal_date, p_meal_type, p_amount_paise, p_reason, v_tx_id
  )
  RETURNING * INTO v_fine;

  UPDATE public.transactions SET source_record_id = v_fine.id WHERE id = v_tx_id;
  RETURN v_fine;
END;
$$;
