export type ThemePreference = 'dark' | 'light';

export type CategoryGroup = 'FOOD' | 'HOSTEL' | 'ACADEMICS' | 'PERSONAL' | 'INCOME' | 'TRANSFER' | 'SETTLEMENT';
export type TransactionType = 'expense' | 'income' | 'transfer' | 'settlement';
export type PaymentMethod = 'UPI' | 'Cash' | 'Debit Card' | 'Bank Transfer' | 'Wallet';
export type SourceModule = 'general' | 'mess' | 'snack' | 'hostel' | 'split' | 'income' | 'fine';
export type MealTime = 'breakfast' | 'lunch' | 'evening_snacks' | 'dinner' | 'other';
export type MessMealType = 'breakfast' | 'lunch' | 'evening_snacks' | 'dinner';
export type UserRole = 'student' | 'admin';
export type MealOperationalStatus = 'running' | 'permanently_cancelled';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type MessCategoryGroup = 'VEG' | 'EGG' | 'FISH' | 'CHICKEN' | 'BIRYANI' | 'FRIED_RICE';

export type MessItemSlug =
  | 'veg_thali'
  | 'egg_thali'
  | 'normal_fish_thali'
  | 'special_fish_thali'
  | 'chicken_thali_70'
  | 'chicken_thali_90'
  | 'biryani'
  | 'fried_rice';

export type IncomeSource = 'parents' | 'scholarship' | 'part_time' | 'freelancing' | 'other' | 'transfer';

export type HostelEssentialType =
  | 'Laundry'
  | 'Ironing'
  | 'Shampoo'
  | 'Soap'
  | 'Toothpaste'
  | 'Detergent'
  | 'Cleaning Supplies'
  | 'Drinking Water'
  | 'Other Essentials';

export interface NotificationPreferences {
  low_balance: boolean;
  budget_limit: boolean;
  high_spending: boolean;
  recurring_due: boolean;
  savings_milestone: boolean;
  low_balance_threshold_paise: number;
}

export interface PrivacySettings {
  hide_balances_on_home: boolean;
  mask_student_roll: boolean;
}

export interface StudentProfile {
  id: string;
  role?: UserRole;
  full_name: string;
  email: string;
  student_id_roll: string;
  department: string;
  academic_year: string;
  current_semester: number;
  hostel_info: string;
  avatar_url: string;
  monthly_pocket_money_paise: number;
  theme_preference: ThemePreference;
  institutional_verified: boolean;
  notification_preferences: NotificationPreferences;
  privacy_settings: PrivacySettings;
  created_at: string;
  updated_at: string;
}

export interface FoodItem {
  id: string;
  user_id: string;
  module: 'mess' | 'snack';
  slug: MessItemSlug | string;
  name: string;
  category_group: MessCategoryGroup | 'SNACK';
  default_price_paise: number | null;
  current_price_paise: number | null;
  is_system: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  category_id: string | null;
  category_name: string;
  category_group: CategoryGroup;
  description: string;
  amount_paise: number;
  occurred_at: string;
  payment_method: PaymentMethod;
  notes: string;
  receipt_url: string;
  source_module: SourceModule;
  source_record_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface IncomeRecord {
  id: string;
  user_id: string;
  transaction_id: string | null;
  source: IncomeSource;
  title: string;
  amount_paise: number;
  received_date: string;
  account_name: string;
  is_internal_transfer: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CustomMealLineItem {
  name: string;
  price_paise: number;
  quantity: number;
}

export interface MessPurchase {
  id: string;
  user_id: string;
  food_item_id: string | null;
  item_slug: MessItemSlug | string;
  item_name_snapshot: string;
  unit_price_paise_snapshot: number;
  quantity: number;
  total_paise: number;
  meal_time: MealTime;
  purchased_at: string;
  notes: string;
  transaction_id: string | null;
  custom_items?: CustomMealLineItem[];
  is_custom?: boolean;
  created_at: string;
  updated_at: string;
}

export interface MessOperationalSettings {
  id: number;
  breakfast_status: MealOperationalStatus;
  evening_snacks_status: MealOperationalStatus;
  breakfast_start_time: string;
  breakfast_deadline_time: string;
  lunch_start_time: string;
  lunch_deadline_time: string;
  evening_snacks_start_time: string;
  evening_snacks_deadline_time: string;
  dinner_start_time: string;
  dinner_deadline_time: string;
  cancellation_deadline_time: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface MealCancellation {
  id: string;
  user_id: string;
  meal_date: string; // YYYY-MM-DD
  meal_type: MessMealType;
  status: 'active' | 'reverted';
  created_at: string;
  updated_at: string;
}

export interface HostelLeaveRequest {
  id: string;
  user_id: string;
  student_name: string;
  student_roll: string;
  departure_date: string; // YYYY-MM-DD
  departure_time: string; // HH:MM
  return_date: string; // YYYY-MM-DD
  return_time: string; // HH:MM
  reason: string;
  status: LeaveStatus;
  admin_note: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MissedMealFine {
  id: string;
  user_id: string;
  meal_date: string; // YYYY-MM-DD
  meal_type: MessMealType;
  amount_paise: number;
  reason: string;
  transaction_id: string | null;
  created_at: string;
}

export interface SnackPurchase {
  id: string;
  user_id: string;
  food_name: string;
  unit_price_paise_snapshot: number;
  quantity: number;
  total_paise: number;
  purchased_at: string;
  notes: string;
  transaction_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface HostelExpense {
  id: string;
  user_id: string;
  item_type: HostelEssentialType;
  custom_name: string;
  amount_paise: number;
  purchased_at: string;
  notes: string;
  transaction_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BudgetLimit {
  id: string;
  user_id: string;
  month_key: string; // YYYY-MM
  category_slug: string;
  category_label: string;
  limit_paise: number;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  name: string;
  target_amount_paise: number;
  current_amount_paise: number;
  target_date: string;
  category_icon: string;
  created_at: string;
  updated_at: string;
}

export interface RoommateGroup {
  id: string;
  created_by: string;
  name: string;
  hostel_room: string;
  invite_code: string;
  created_at: string;
  updated_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string | null;
  display_name: string;
  email: string;
  roll_number: string;
  role: 'admin' | 'member';
  status: 'active' | 'invited';
  created_at: string;
}

export interface ExpenseSplit {
  id: string;
  shared_expense_id: string;
  member_id: string;
  share_amount_paise: number;
}

export interface SharedExpense {
  id: string;
  group_id: string;
  paid_by_member_id: string;
  created_by_user_id: string;
  title: string;
  total_amount_paise: number;
  split_mode: 'equal' | 'custom';
  occurred_at: string;
  notes: string;
  splits: ExpenseSplit[];
  created_at: string;
  updated_at: string;
}

export interface Settlement {
  id: string;
  group_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_paise: number;
  settled_at: string;
  notes: string;
  created_by_user_id: string;
  transaction_id: string | null;
  created_at: string;
}

export interface RecurringExpense {
  id: string;
  user_id: string;
  title: string;
  category_name: string;
  amount_paise: number;
  cadence: 'weekly' | 'monthly';
  next_due_date: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: 'low_balance' | 'budget_limit' | 'high_spending' | 'recurring_due' | 'savings_milestone';
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface SmartInsight {
  id: string;
  tone: 'neutral' | 'positive' | 'warning';
  isEstimate?: boolean;
  title: string;
  detail: string;
}
