-- ============================================================================
-- CAMPUSCASH | HIT HALDIA — Update HIT Mess Menu Prices & Add Egg Thali (Migration 005)
-- ============================================================================

ALTER TABLE public.food_items
  DROP CONSTRAINT IF EXISTS food_items_category_group_check;

ALTER TABLE public.food_items
  ADD CONSTRAINT food_items_category_group_check
  CHECK (category_group IN ('VEG', 'EGG', 'FISH', 'CHICKEN', 'BIRYANI', 'FRIED_RICE', 'SNACK'));

-- Backfill Egg Thali for any existing student profiles
INSERT INTO public.food_items (user_id, module, slug, name, category_group, default_price_paise, current_price_paise, is_system, sort_order)
SELECT id, 'mess', 'egg_thali', 'Egg Thali', 'EGG', 4000, 4000, TRUE, 2
FROM public.profiles
ON CONFLICT (user_id, module, slug) DO NOTHING;
