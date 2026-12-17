-- ============================================================================
-- CAMPUSCASH | HIT HALDIA — World-Class Auth Trigger, Hardened RLS & Atomic Settlements (Migration 004)
-- ============================================================================

-- 1. Automatic Profile + Default Monthly Budget Provisioning on auth.users Signup
-- Works seamlessly even when "Confirm email" is enabled in Supabase Auth (when client session is null).
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_meta JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_full_name TEXT := COALESCE(NULLIF(trim(v_meta->>'full_name'), ''), split_part(COALESCE(NEW.email, 'HIT Student'), '@', 1));
  v_roll TEXT := COALESCE(NULLIF(trim(v_meta->>'student_id_roll'), ''), 'HIT/PENDING');
  v_dept TEXT := COALESCE(NULLIF(trim(v_meta->>'department'), ''), 'Computer Science & Engineering (CSE)');
  v_year TEXT := COALESCE(NULLIF(trim(v_meta->>'academic_year'), ''), '1st Year');
  v_sem INTEGER := LEAST(10, GREATEST(1, COALESCE((v_meta->>'current_semester')::INTEGER, 1)));
  v_hostel TEXT := NULLIF(trim(v_meta->>'hostel_info'), '');
  v_pocket BIGINT := GREATEST(0, COALESCE((v_meta->>'monthly_pocket_money_paise')::BIGINT, 0));
  v_month TEXT := to_char(NOW(), 'YYYY-MM');
BEGIN
  INSERT INTO public.profiles (
    id, full_name, email, student_id_roll, department, academic_year,
    current_semester, hostel_info, avatar_url, monthly_pocket_money_paise, institutional_verified
  ) VALUES (
    NEW.id,
    v_full_name,
    COALESCE(NEW.email, NEW.id::text || '@hithaldia.ac.in'),
    upper(v_roll),
    v_dept,
    v_year,
    v_sem,
    v_hostel,
    NULLIF(v_meta->>'avatar_url', ''),
    v_pocket,
    NEW.email_confirmed_at IS NOT NULL
  )
  ON CONFLICT (id) DO NOTHING;

  -- Provision initial monthly budget rows
  INSERT INTO public.budgets (user_id, month_key, category_slug, category_label, limit_paise)
  VALUES
    (NEW.id, v_month, 'total', 'Monthly Total Budget', v_pocket),
    (NEW.id, v_month, 'hostel_mess', 'Hostel Mess', 0),
    (NEW.id, v_month, 'evening_snacks', 'Evening Snacks', 0),
    (NEW.id, v_month, 'transportation', 'Transportation', 0),
    (NEW.id, v_month, 'shopping', 'Shopping', 0),
    (NEW.id, v_month, 'entertainment', 'Entertainment', 0),
    (NEW.id, v_month, 'personal', 'Personal', 0)
  ON CONFLICT (user_id, month_key, category_slug) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auth_user_created ON auth.users;
CREATE TRIGGER trg_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();

-- Keep institutional_verified synced when email is confirmed
CREATE OR REPLACE FUNCTION public.sync_email_verification()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    UPDATE public.profiles SET institutional_verified = TRUE WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auth_user_verified ON auth.users;
CREATE TRIGGER trg_auth_user_verified
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_email_verification();

-- 2. Atomic Settlement RPC (inserts settlement + optional personal ledger transaction atomically)
CREATE OR REPLACE FUNCTION public.record_settlement(
  p_group_id UUID,
  p_from_member_id UUID,
  p_to_member_id UUID,
  p_amount_paise BIGINT,
  p_settled_at TIMESTAMPTZ DEFAULT NOW(),
  p_notes TEXT DEFAULT NULL,
  p_record_personal_tx BOOLEAN DEFAULT TRUE
)
RETURNS public.settlements
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tx_id UUID := NULL;
  v_settlement public.settlements;
  v_from_name TEXT;
  v_to_name TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_roommate_group_member(p_group_id) THEN
    RAISE EXCEPTION 'Not authorized for this roommate group';
  END IF;
  IF p_amount_paise <= 0 OR p_from_member_id = p_to_member_id THEN
    RAISE EXCEPTION 'Invalid settlement parameters';
  END IF;

  SELECT display_name INTO v_from_name FROM public.group_members WHERE id = p_from_member_id AND group_id = p_group_id;
  SELECT display_name INTO v_to_name FROM public.group_members WHERE id = p_to_member_id AND group_id = p_group_id;
  IF v_from_name IS NULL OR v_to_name IS NULL THEN
    RAISE EXCEPTION 'Members must belong to this roommate group';
  END IF;

  IF p_record_personal_tx THEN
    INSERT INTO public.transactions (
      user_id, type, category_name, category_group, description,
      amount_paise, occurred_at, payment_method, notes, source_module
    ) VALUES (
      v_uid, 'settlement', 'Roommate Settlement', 'SETTLEMENT',
      'Settled: ' || v_from_name || ' → ' || v_to_name,
      p_amount_paise, p_settled_at, 'UPI', p_notes, 'split'
    )
    RETURNING id INTO v_tx_id;
  END IF;

  INSERT INTO public.settlements (
    group_id, from_member_id, to_member_id, amount_paise, settled_at, notes, created_by_user_id, transaction_id
  ) VALUES (
    p_group_id, p_from_member_id, p_to_member_id, p_amount_paise, p_settled_at, p_notes, v_uid, v_tx_id
  )
  RETURNING * INTO v_settlement;

  RETURN v_settlement;
END;
$$;

-- 3. Harden RLS Policies (TO authenticated + initPlan (SELECT auth.uid()) + Storage UPDATE for upsert)
DROP POLICY IF EXISTS "profiles_owner_all" ON public.profiles;
CREATE POLICY "profiles_owner_all" ON public.profiles
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "transactions_owner_all" ON public.transactions;
CREATE POLICY "transactions_owner_all" ON public.transactions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "food_items_owner_all" ON public.food_items;
CREATE POLICY "food_items_owner_all" ON public.food_items
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "income_records_owner_all" ON public.income_records;
CREATE POLICY "income_records_owner_all" ON public.income_records
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "mess_purchases_owner_all" ON public.mess_purchases;
CREATE POLICY "mess_purchases_owner_all" ON public.mess_purchases
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "snack_purchases_owner_all" ON public.snack_purchases;
CREATE POLICY "snack_purchases_owner_all" ON public.snack_purchases
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "hostel_expenses_owner_all" ON public.hostel_expenses;
CREATE POLICY "hostel_expenses_owner_all" ON public.hostel_expenses
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "budgets_owner_all" ON public.budgets;
CREATE POLICY "budgets_owner_all" ON public.budgets
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "savings_goals_owner_all" ON public.savings_goals;
CREATE POLICY "savings_goals_owner_all" ON public.savings_goals
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "recurring_expenses_owner_all" ON public.recurring_expenses;
CREATE POLICY "recurring_expenses_owner_all" ON public.recurring_expenses
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "notifications_owner_all" ON public.notifications;
CREATE POLICY "notifications_owner_all" ON public.notifications
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Storage upsert requires INSERT + SELECT + UPDATE
DROP POLICY IF EXISTS "avatars_owner_update" ON storage.objects;
CREATE POLICY "avatars_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (SELECT auth.uid())::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'avatars' AND (SELECT auth.uid())::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "receipts_owner_update" ON storage.objects;
CREATE POLICY "receipts_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'receipts' AND (SELECT auth.uid())::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'receipts' AND (SELECT auth.uid())::text = (storage.foldername(name))[1]);
