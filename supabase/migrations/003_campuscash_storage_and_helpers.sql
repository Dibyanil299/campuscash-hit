-- ============================================================================
-- CAMPUSCASH | HIT HALDIA — Extended Atomic RPCs & Storage RLS (Migration 003)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_hostel_expense(
  p_item_type TEXT,
  p_custom_name TEXT,
  p_amount_paise BIGINT,
  p_purchased_at TIMESTAMPTZ,
  p_notes TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'UPI'
)
RETURNS public.hostel_expenses
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tx_id UUID;
  v_he public.hostel_expenses;
  v_cat TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_amount_paise <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;

  v_cat := CASE
    WHEN p_item_type IN ('Laundry', 'Ironing', 'Cleaning Supplies', 'Drinking Water') THEN p_item_type
    WHEN p_item_type IN ('Shampoo', 'Soap', 'Toothpaste', 'Detergent') THEN 'Toiletries'
    ELSE 'Other Essentials'
  END;

  INSERT INTO public.transactions (
    user_id, type, category_name, category_group, description,
    amount_paise, occurred_at, payment_method, notes, source_module
  ) VALUES (
    v_uid, 'expense', v_cat, 'HOSTEL',
    COALESCE(NULLIF(trim(p_custom_name), ''), p_item_type),
    p_amount_paise, p_purchased_at, p_payment_method, p_notes, 'hostel'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.hostel_expenses (
    user_id, item_type, custom_name, amount_paise, purchased_at, notes, transaction_id
  ) VALUES (
    v_uid, p_item_type, COALESCE(NULLIF(trim(p_custom_name), ''), p_item_type),
    p_amount_paise, p_purchased_at, p_notes, v_tx_id
  )
  RETURNING * INTO v_he;

  UPDATE public.transactions SET source_record_id = v_he.id WHERE id = v_tx_id;
  RETURN v_he;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_income(
  p_source TEXT,
  p_title TEXT,
  p_amount_paise BIGINT,
  p_received_date DATE,
  p_account_name TEXT DEFAULT 'Primary UPI',
  p_is_internal_transfer BOOLEAN DEFAULT FALSE,
  p_notes TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'Bank Transfer'
)
RETURNS public.income_records
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tx_id UUID;
  v_inc public.income_records;
  v_tx_type TEXT := CASE WHEN p_is_internal_transfer THEN 'transfer' ELSE 'income' END;
  v_cat_group TEXT := CASE WHEN p_is_internal_transfer THEN 'TRANSFER' ELSE 'INCOME' END;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_amount_paise <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;

  INSERT INTO public.transactions (
    user_id, type, category_name, category_group, description,
    amount_paise, occurred_at, payment_method, notes, source_module
  ) VALUES (
    v_uid, v_tx_type, initcap(replace(p_source, '_', ' ')), v_cat_group,
    trim(p_title), p_amount_paise, (p_received_date::text || 'T12:00:00Z')::timestamptz,
    p_payment_method, p_notes, 'income'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.income_records (
    user_id, transaction_id, source, title, amount_paise,
    received_date, account_name, is_internal_transfer, notes
  ) VALUES (
    v_uid, v_tx_id, p_source, trim(p_title), p_amount_paise,
    p_received_date, p_account_name, p_is_internal_transfer, p_notes
  )
  RETURNING * INTO v_inc;

  UPDATE public.transactions SET source_record_id = v_inc.id WHERE id = v_tx_id;
  RETURN v_inc;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_roommate_group_by_invite(p_invite_code TEXT, p_display_name TEXT)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  SELECT id INTO v_gid FROM public.roommate_groups WHERE invite_code = trim(lower(p_invite_code));
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid roommate invite code'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.group_members WHERE group_id = v_gid AND user_id = v_uid
  ) THEN
    INSERT INTO public.group_members (group_id, user_id, display_name, role, status)
    VALUES (v_gid, v_uid, COALESCE(NULLIF(trim(p_display_name), ''), 'HIT Student'), 'member', 'active');
  END IF;
  RETURN v_gid;
END;
$$;

-- Storage buckets (private; owner-only via RLS)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', FALSE), ('receipts', 'receipts', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "avatars_owner_select" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "avatars_owner_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "receipts_owner_select" ON storage.objects
  FOR SELECT USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "receipts_owner_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "receipts_owner_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
