-- ============================================================================
-- CAMPUSCASH | HIT HALDIA — Atomic RPCs, Default Seeds, & Row Level Security
-- ============================================================================

-- Helper: updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'food_items', 'transactions', 'income_records',
    'mess_purchases', 'snack_purchases', 'hostel_expenses',
    'budgets', 'savings_goals', 'roommate_groups', 'shared_expenses', 'recurring_expenses'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', t, t);
  END LOOP;
END $$;

-- Seed system expense categories (global readable)
INSERT INTO public.expense_categories (id, user_id, group_name, name, slug, icon, is_system)
VALUES
  ('10000000-0000-4000-8000-000000000001', NULL, 'FOOD', 'Hostel Mess', 'hostel_mess', 'utensils', TRUE),
  ('10000000-0000-4000-8000-000000000002', NULL, 'FOOD', 'Evening Snacks', 'evening_snacks', 'coffee', TRUE),
  ('10000000-0000-4000-8000-000000000003', NULL, 'FOOD', 'Outside Food', 'outside_food', 'soup', TRUE),
  ('10000000-0000-4000-8000-000000000004', NULL, 'FOOD', 'Groceries', 'groceries', 'shopping-basket', TRUE),
  ('10000000-0000-4000-8000-000000000005', NULL, 'FOOD', 'Beverages', 'beverages', 'cup-soda', TRUE),
  ('10000000-0000-4000-8000-000000000006', NULL, 'HOSTEL', 'Laundry', 'laundry', 'shirt', TRUE),
  ('10000000-0000-4000-8000-000000000007', NULL, 'HOSTEL', 'Ironing', 'ironing', 'sparkles', TRUE),
  ('10000000-0000-4000-8000-000000000008', NULL, 'HOSTEL', 'Toiletries', 'toiletries', 'droplets', TRUE),
  ('10000000-0000-4000-8000-000000000009', NULL, 'HOSTEL', 'Cleaning Supplies', 'cleaning_supplies', 'spray-can', TRUE),
  ('10000000-0000-4000-8000-000000000010', NULL, 'HOSTEL', 'Drinking Water', 'drinking_water', 'glass-water', TRUE),
  ('10000000-0000-4000-8000-000000000011', NULL, 'HOSTEL', 'Other Essentials', 'other_essentials', 'package', TRUE),
  ('10000000-0000-4000-8000-000000000012', NULL, 'ACADEMICS', 'Stationery', 'stationery', 'pen-tool', TRUE),
  ('10000000-0000-4000-8000-000000000013', NULL, 'ACADEMICS', 'Photocopy', 'photocopy', 'printer', TRUE),
  ('10000000-0000-4000-8000-000000000014', NULL, 'ACADEMICS', 'Books', 'books', 'book-open', TRUE),
  ('10000000-0000-4000-8000-000000000015', NULL, 'ACADEMICS', 'College Expenses', 'college_expenses', 'graduation-cap', TRUE),
  ('10000000-0000-4000-8000-000000000016', NULL, 'PERSONAL', 'Transportation', 'transportation', 'bus', TRUE),
  ('10000000-0000-4000-8000-000000000017', NULL, 'PERSONAL', 'Shopping', 'shopping', 'shopping-bag', TRUE),
  ('10000000-0000-4000-8000-000000000018', NULL, 'PERSONAL', 'Entertainment', 'entertainment', 'film', TRUE),
  ('10000000-0000-4000-8000-000000000019', NULL, 'PERSONAL', 'Mobile Recharge', 'mobile_recharge', 'smartphone', TRUE),
  ('10000000-0000-4000-8000-000000000020', NULL, 'PERSONAL', 'Subscriptions', 'subscriptions', 'repeat', TRUE),
  ('10000000-0000-4000-8000-000000000021', NULL, 'PERSONAL', 'Medical', 'medical', 'heart-pulse', TRUE),
  ('10000000-0000-4000-8000-000000000022', NULL, 'PERSONAL', 'Other', 'other', 'circle-ellipsis', TRUE)
ON CONFLICT DO NOTHING;

-- Provision default HIT Hostel Mess menu items when a student profile is created
CREATE OR REPLACE FUNCTION public.provision_student_mess_catalog()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.food_items (user_id, module, slug, name, category_group, default_price_paise, current_price_paise, is_system, sort_order)
  VALUES
    (NEW.id, 'mess', 'veg_thali', 'Veg Thali', 'VEG', 3500, 3500, TRUE, 1),
    (NEW.id, 'mess', 'egg_thali', 'Egg Thali', 'EGG', 4000, 4000, TRUE, 2),
    (NEW.id, 'mess', 'normal_fish_thali', 'Normal Fish Thali', 'FISH', 5000, 5000, TRUE, 3),
    (NEW.id, 'mess', 'special_fish_thali', 'Special Fish Thali', 'FISH', 7500, 7500, TRUE, 4),
    (NEW.id, 'mess', 'chicken_thali_70', 'Chicken Thali — ₹70', 'CHICKEN', 7000, 7000, TRUE, 5),
    (NEW.id, 'mess', 'chicken_thali_90', 'Chicken Thali — ₹90', 'CHICKEN', 9000, 9000, TRUE, 6),
    (NEW.id, 'mess', 'biryani', 'Biryani', 'BIRYANI', 12500, 12500, TRUE, 7),
    (NEW.id, 'mess', 'fried_rice', 'Fried Rice', 'FRIED_RICE', 12000, 12000, TRUE, 8)
  ON CONFLICT (user_id, module, slug) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_provision_mess_catalog ON public.profiles;
CREATE TRIGGER trg_provision_mess_catalog
AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.provision_student_mess_catalog();

-- Helper function for Roommate Group RLS
CREATE OR REPLACE FUNCTION public.is_roommate_group_member(gid UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members gm
    WHERE gm.group_id = gid AND gm.user_id = auth.uid()
  );
$$;

-- ============================================================================
-- Atomic RPCs (Multi-record financial integrity)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_mess_purchase(
  p_food_item_id UUID,
  p_unit_price_paise BIGINT,
  p_quantity INTEGER,
  p_meal_time TEXT,
  p_purchased_at TIMESTAMPTZ,
  p_notes TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'UPI',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS public.mess_purchases
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_item public.food_items;
  v_tx_id UUID;
  v_mess public.mess_purchases;
  v_total BIGINT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_unit_price_paise <= 0 OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Price and quantity must be positive integers';
  END IF;

  SELECT * INTO v_item FROM public.food_items WHERE id = p_food_item_id AND user_id = v_uid AND module = 'mess';
  IF NOT FOUND THEN RAISE EXCEPTION 'Mess item not found'; END IF;

  v_total := p_unit_price_paise * p_quantity;

  INSERT INTO public.transactions (
    user_id, type, category_name, category_group, description,
    amount_paise, occurred_at, payment_method, notes, source_module, idempotency_key
  ) VALUES (
    v_uid, 'expense', 'Hostel Mess', 'FOOD',
    v_item.name || CASE WHEN p_quantity > 1 THEN ' × ' || p_quantity ELSE '' END,
    v_total, p_purchased_at, p_payment_method, p_notes, 'mess', p_idempotency_key
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.mess_purchases (
    user_id, food_item_id, item_slug, item_name_snapshot,
    unit_price_paise_snapshot, quantity, meal_time, purchased_at, notes, transaction_id
  ) VALUES (
    v_uid, v_item.id, v_item.slug, v_item.name,
    p_unit_price_paise, p_quantity, p_meal_time, p_purchased_at, p_notes, v_tx_id
  )
  RETURNING * INTO v_mess;

  UPDATE public.transactions SET source_record_id = v_mess.id WHERE id = v_tx_id;
  RETURN v_mess;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_snack_purchase(
  p_food_name TEXT,
  p_unit_price_paise BIGINT,
  p_quantity INTEGER,
  p_purchased_at TIMESTAMPTZ,
  p_notes TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'UPI',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS public.snack_purchases
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tx_id UUID;
  v_snack public.snack_purchases;
  v_total BIGINT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF char_length(trim(p_food_name)) = 0 OR p_unit_price_paise <= 0 OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Invalid snack entry';
  END IF;

  v_total := p_unit_price_paise * p_quantity;

  INSERT INTO public.transactions (
    user_id, type, category_name, category_group, description,
    amount_paise, occurred_at, payment_method, notes, source_module, idempotency_key
  ) VALUES (
    v_uid, 'expense', 'Evening Snacks', 'FOOD',
    trim(p_food_name) || CASE WHEN p_quantity > 1 THEN ' × ' || p_quantity ELSE '' END,
    v_total, p_purchased_at, p_payment_method, p_notes, 'snack', p_idempotency_key
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.snack_purchases (
    user_id, food_name, unit_price_paise_snapshot, quantity, purchased_at, notes, transaction_id
  ) VALUES (
    v_uid, trim(p_food_name), p_unit_price_paise, p_quantity, p_purchased_at, p_notes, v_tx_id
  )
  RETURNING * INTO v_snack;

  UPDATE public.transactions SET source_record_id = v_snack.id WHERE id = v_tx_id;
  RETURN v_snack;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_shared_expense(
  p_group_id UUID,
  p_paid_by_member_id UUID,
  p_title TEXT,
  p_total_amount_paise BIGINT,
  p_split_mode TEXT,
  p_occurred_at TIMESTAMPTZ,
  p_notes TEXT,
  p_splits JSONB
)
RETURNS public.shared_expenses
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_expense public.shared_expenses;
  v_sum BIGINT := 0;
  v_item JSONB;
BEGIN
  IF v_uid IS NULL OR NOT public.is_roommate_group_member(p_group_id) THEN
    RAISE EXCEPTION 'Not authorized for this roommate group';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_splits) LOOP
    v_sum := v_sum + (v_item->>'share_amount_paise')::BIGINT;
  END LOOP;

  IF v_sum <> p_total_amount_paise THEN
    RAISE EXCEPTION 'Split sum (%) must equal total amount (%)', v_sum, p_total_amount_paise;
  END IF;

  INSERT INTO public.shared_expenses (
    group_id, paid_by_member_id, created_by_user_id, title, total_amount_paise, split_mode, occurred_at, notes
  ) VALUES (
    p_group_id, p_paid_by_member_id, v_uid, trim(p_title), p_total_amount_paise, p_split_mode, p_occurred_at, p_notes
  )
  RETURNING * INTO v_expense;

  INSERT INTO public.expense_splits (shared_expense_id, member_id, share_amount_paise)
  SELECT v_expense.id, (item->>'member_id')::UUID, (item->>'share_amount_paise')::BIGINT
  FROM jsonb_array_elements(p_splits) AS item;

  RETURN v_expense;
END;
$$;

-- ============================================================================
-- Enable Row Level Security (RLS) on ALL 17 tables
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mess_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.snack_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roommate_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Personal Owner Policies
CREATE POLICY "profiles_owner_all" ON public.profiles FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "categories_read_system_or_owner" ON public.expense_categories FOR SELECT USING (is_system = TRUE OR auth.uid() = user_id);
CREATE POLICY "categories_write_owner" ON public.expense_categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "food_items_owner_all" ON public.food_items FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "transactions_owner_all" ON public.transactions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "income_records_owner_all" ON public.income_records FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "mess_purchases_owner_all" ON public.mess_purchases FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "snack_purchases_owner_all" ON public.snack_purchases FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "hostel_expenses_owner_all" ON public.hostel_expenses FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "budgets_owner_all" ON public.budgets FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "savings_goals_owner_all" ON public.savings_goals FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "recurring_expenses_owner_all" ON public.recurring_expenses FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notifications_owner_all" ON public.notifications FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Roommate Group Member-Only Policies
CREATE POLICY "roommate_groups_member_select" ON public.roommate_groups
  FOR SELECT USING (created_by = auth.uid() OR public.is_roommate_group_member(id));
CREATE POLICY "roommate_groups_owner_insert" ON public.roommate_groups
  FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY "roommate_groups_owner_modify" ON public.roommate_groups
  FOR UPDATE USING (auth.uid() = created_by);
CREATE POLICY "roommate_groups_owner_delete" ON public.roommate_groups
  FOR DELETE USING (auth.uid() = created_by);

CREATE POLICY "group_members_member_select" ON public.group_members
  FOR SELECT USING (public.is_roommate_group_member(group_id));
CREATE POLICY "group_members_member_insert" ON public.group_members
  FOR INSERT WITH CHECK (
    public.is_roommate_group_member(group_id)
    OR EXISTS (SELECT 1 FROM public.roommate_groups rg WHERE rg.id = group_id AND rg.created_by = auth.uid())
  );
CREATE POLICY "group_members_member_delete" ON public.group_members
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.roommate_groups rg WHERE rg.id = group_id AND rg.created_by = auth.uid())
  );

CREATE POLICY "shared_expenses_member_all" ON public.shared_expenses
  FOR ALL USING (public.is_roommate_group_member(group_id))
  WITH CHECK (public.is_roommate_group_member(group_id));

CREATE POLICY "expense_splits_member_all" ON public.expense_splits
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.shared_expenses se
      WHERE se.id = shared_expense_id AND public.is_roommate_group_member(se.group_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shared_expenses se
      WHERE se.id = shared_expense_id AND public.is_roommate_group_member(se.group_id)
    )
  );

CREATE POLICY "settlements_member_all" ON public.settlements
  FOR ALL USING (public.is_roommate_group_member(group_id))
  WITH CHECK (public.is_roommate_group_member(group_id));
