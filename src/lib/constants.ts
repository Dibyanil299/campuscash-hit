import type {
  CategoryGroup,
  HostelEssentialType,
  IncomeSource,
  MessCategoryGroup,
  MessItemSlug,
  PaymentMethod,
} from '../types/domain';

export const BRAND = {
  name: 'CAMPUSCASH',
  institution: 'HIT HALDIA',
  fullTitle: 'CAMPUSCASH | HIT HALDIA',
  tagline: 'Your Campus. Your Money. Your Control.',
  collegeName: 'Haldia Institute of Technology, Haldia',
  disclaimer:
    'Built exclusively for Haldia Institute of Technology students. Independent student companion — not officially affiliated with HIT Haldia.',
};

export const HIT_DEPARTMENTS = [
  'Computer Science & Engineering (CSE)',
  'CSE (Artificial Intelligence & Machine Learning)',
  'CSE (Data Science)',
  'CSE (Cyber Security)',
  'Information Technology (IT)',
  'Electronics & Communication Engineering (ECE)',
  'Electrical Engineering (EE)',
  'Mechanical Engineering (ME)',
  'Civil Engineering (CE)',
  'Chemical Engineering (CHE)',
  'Biotechnology (BT)',
  'Food Technology (FT)',
  'Applied Electronics & Instrumentation (AEIE)',
  'MCA',
  'MBA',
] as const;

export const ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'PG 1st Year', 'PG 2nd Year'] as const;

export const HOSTEL_OPTIONS = [
  'On-Campus Boys Hostel',
  'On-Campus Girls Hostel',
  'Off-Campus / Mess / PG (Haldia)',
  'Day Scholar (No Hostel)',
] as const;

export interface ExpenseCategoryDef {
  group: Exclude<CategoryGroup, 'INCOME' | 'TRANSFER' | 'SETTLEMENT'>;
  name: string;
  slug: string;
}

export const EXPENSE_CATEGORIES: ExpenseCategoryDef[] = [
  // FOOD
  { group: 'FOOD', name: 'Hostel Mess', slug: 'hostel_mess' },
  { group: 'FOOD', name: 'Evening Snacks', slug: 'evening_snacks' },
  { group: 'FOOD', name: 'Outside Food', slug: 'outside_food' },
  { group: 'FOOD', name: 'Groceries', slug: 'groceries' },
  { group: 'FOOD', name: 'Beverages', slug: 'beverages' },
  // HOSTEL
  { group: 'HOSTEL', name: 'Laundry', slug: 'laundry' },
  { group: 'HOSTEL', name: 'Ironing', slug: 'ironing' },
  { group: 'HOSTEL', name: 'Toiletries', slug: 'toiletries' },
  { group: 'HOSTEL', name: 'Cleaning Supplies', slug: 'cleaning_supplies' },
  { group: 'HOSTEL', name: 'Drinking Water', slug: 'drinking_water' },
  { group: 'HOSTEL', name: 'Other Essentials', slug: 'other_essentials' },
  // ACADEMICS
  { group: 'ACADEMICS', name: 'Stationery', slug: 'stationery' },
  { group: 'ACADEMICS', name: 'Photocopy', slug: 'photocopy' },
  { group: 'ACADEMICS', name: 'Books', slug: 'books' },
  { group: 'ACADEMICS', name: 'College Expenses', slug: 'college_expenses' },
  // PERSONAL
  { group: 'PERSONAL', name: 'Transportation', slug: 'transportation' },
  { group: 'PERSONAL', name: 'Shopping', slug: 'shopping' },
  { group: 'PERSONAL', name: 'Entertainment', slug: 'entertainment' },
  { group: 'PERSONAL', name: 'Mobile Recharge', slug: 'mobile_recharge' },
  { group: 'PERSONAL', name: 'Subscriptions', slug: 'subscriptions' },
  { group: 'PERSONAL', name: 'Medical', slug: 'medical' },
  { group: 'PERSONAL', name: 'Other', slug: 'other' },
];

export interface DefaultMessMenuItem {
  slug: MessItemSlug;
  name: string;
  categoryGroup: MessCategoryGroup;
  defaultPricePaise: number;
  subtitle: string;
  sortOrder: number;
}

/**
 * Exact HIT Hostel Mess Menu Specification:
 * - Veg Thali (custom configurable)
 * - Normal Fish Thali & Special Fish Thali (completely separate)
 * - Chicken Thali ₹70 & Chicken Thali ₹90 (completely separate, editable)
 * - Biryani (custom configurable)
 * - Fried Rice (custom configurable)
 */
export const DEFAULT_MESS_MENU: DefaultMessMenuItem[] = [
  {
    slug: 'veg_thali',
    name: 'Veg Thali',
    categoryGroup: 'VEG',
    defaultPricePaise: 3500,
    subtitle: 'Configurable daily veg thali',
    sortOrder: 1,
  },
  {
    slug: 'egg_thali',
    name: 'Egg Thali',
    categoryGroup: 'EGG',
    defaultPricePaise: 4000,
    subtitle: 'Configurable egg thali',
    sortOrder: 2,
  },
  {
    slug: 'normal_fish_thali',
    name: 'Normal Fish Thali',
    categoryGroup: 'FISH',
    defaultPricePaise: 5000,
    subtitle: 'Standard fish meal · Separate item',
    sortOrder: 3,
  },
  {
    slug: 'special_fish_thali',
    name: 'Special Fish Thali',
    categoryGroup: 'FISH',
    defaultPricePaise: 7500,
    subtitle: 'Special fish meal · Separate item',
    sortOrder: 4,
  },
  {
    slug: 'chicken_thali_70',
    name: 'Chicken Thali — ₹70',
    categoryGroup: 'CHICKEN',
    defaultPricePaise: 7000,
    subtitle: '₹70 variant · Editable price',
    sortOrder: 5,
  },
  {
    slug: 'chicken_thali_90',
    name: 'Chicken Thali — ₹90',
    categoryGroup: 'CHICKEN',
    defaultPricePaise: 9000,
    subtitle: '₹90 variant · Editable price',
    sortOrder: 6,
  },
  {
    slug: 'biryani',
    name: 'Biryani',
    categoryGroup: 'BIRYANI',
    defaultPricePaise: 12500,
    subtitle: 'Configurable biryani meal',
    sortOrder: 7,
  },
  {
    slug: 'fried_rice',
    name: 'Fried Rice',
    categoryGroup: 'FRIED_RICE',
    defaultPricePaise: 12000,
    subtitle: 'Configurable fried rice meal',
    sortOrder: 8,
  },
];

/**
 * Suggested Evening Snacks (NO hardcoded prices — student always enters actual price paid).
 */
export const SUGGESTED_EVENING_SNACKS = [
  'Samosa',
  'Momo',
  'Chowmein',
  'Roll',
  'Egg Roll',
  'Chicken Roll',
  'Singara',
  'Ghugni',
  'Pakora',
  'Maggi',
  'Sandwich',
  'Burger',
  'Pizza',
  'Tea',
  'Coffee',
  'Cold Drinks',
  'Biscuits',
  'Other',
] as const;

export const HOSTEL_ESSENTIAL_TYPES: HostelEssentialType[] = [
  'Laundry',
  'Ironing',
  'Shampoo',
  'Soap',
  'Toothpaste',
  'Detergent',
  'Cleaning Supplies',
  'Drinking Water',
  'Other Essentials',
];

export const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Debit Card', 'Bank Transfer', 'Wallet'];

export const INCOME_SOURCES: { value: IncomeSource; label: string }[] = [
  { value: 'parents', label: 'Parents / Family' },
  { value: 'scholarship', label: 'Scholarship' },
  { value: 'part_time', label: 'Part-time Income' },
  { value: 'freelancing', label: 'Freelancing' },
  { value: 'other', label: 'Other Income' },
  { value: 'transfer', label: 'Self Account Transfer (Non-Income)' },
];

export const DEFAULT_BUDGET_CATEGORIES = [
  { slug: 'total', label: 'Monthly Total Budget' },
  { slug: 'hostel_mess', label: 'Hostel Mess' },
  { slug: 'evening_snacks', label: 'Evening Snacks' },
  { slug: 'transportation', label: 'Transportation' },
  { slug: 'shopping', label: 'Shopping' },
  { slug: 'entertainment', label: 'Entertainment' },
  { slug: 'personal', label: 'Personal' },
] as const;

export const GOAL_SUGGESTIONS = [
  'Smartphone',
  'Laptop',
  'Headphones',
  'Vacation',
  'Emergency Fund',
  'Personal Savings',
] as const;
