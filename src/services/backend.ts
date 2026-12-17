import { DEFAULT_BUDGET_CATEGORIES, DEFAULT_MESS_MENU } from '../lib/constants';
import { getMonthKey } from '../lib/analytics';
import {
  computePendingMissedMealFines,
  DEFAULT_MESS_OPERATIONAL_SETTINGS,
  isMealExemptByLeave,
  MESS_MEAL_TYPES,
} from '../lib/messRules';
import { multiplyPaise, sumPaise } from '../lib/money';
import { validateSplitsSum } from '../lib/splits';
import type {
  AppNotification,
  BudgetLimit,
  CategoryGroup,
  CustomMealLineItem,
  FoodItem,
  GroupMember,
  HostelEssentialType,
  HostelExpense,
  HostelLeaveRequest,
  IncomeRecord,
  IncomeSource,
  MealCancellation,
  MealTime,
  MessMealType,
  MessOperationalSettings,
  MessPurchase,
  MissedMealFine,
  PaymentMethod,
  RecurringExpense,
  RoommateGroup,
  SavingsGoal,
  Settlement,
  SharedExpense,
  SnackPurchase,
  StudentProfile,
  Transaction,
  UserRole,
} from '../types/domain';
import { isSupabaseConfigured, requireHitEmailVerification, supabase } from './supabaseClient';

export interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
  student_id_roll: string;
  department: string;
  academic_year: string;
  current_semester: number;
  hostel_info: string;
  avatar_url?: string;
  monthly_pocket_money_paise: number;
  role?: UserRole;
}

export interface AddTransactionInput {
  type: 'expense' | 'income' | 'transfer' | 'settlement';
  category_name: string;
  category_group: CategoryGroup;
  description: string;
  amount_paise: number;
  occurred_at: string;
  payment_method: PaymentMethod;
  notes?: string;
  receipt_url?: string;
}

export interface AddMessPurchaseInput {
  food_item_id: string;
  unit_price_paise: number;
  quantity: number;
  meal_time: MealTime;
  purchased_at: string;
  notes?: string;
  payment_method?: PaymentMethod;
}

export interface AddSnackPurchaseInput {
  food_name: string;
  unit_price_paise: number;
  quantity: number;
  purchased_at: string;
  notes?: string;
  payment_method?: PaymentMethod;
}

export interface AddHostelExpenseInput {
  item_type: HostelEssentialType;
  custom_name: string;
  amount_paise: number;
  purchased_at: string;
  notes?: string;
  payment_method?: PaymentMethod;
}

export interface AddIncomeInput {
  source: IncomeSource;
  title: string;
  amount_paise: number;
  received_date: string;
  account_name: string;
  is_internal_transfer: boolean;
  notes?: string;
  payment_method?: PaymentMethod;
}

export interface AddSharedExpenseInput {
  group_id: string;
  paid_by_member_id: string;
  title: string;
  total_amount_paise: number;
  split_mode: 'equal' | 'custom';
  occurred_at: string;
  notes?: string;
  splits: { member_id: string; share_amount_paise: number }[];
}

export interface AddSettlementInput {
  group_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_paise: number;
  settled_at: string;
  notes?: string;
  record_personal_tx?: boolean;
}

export interface UserWorkspaceData {
  profile: StudentProfile;
  foodItems: FoodItem[];
  transactions: Transaction[];
  incomeRecords: IncomeRecord[];
  messPurchases: MessPurchase[];
  snackPurchases: SnackPurchase[];
  hostelExpenses: HostelExpense[];
  budgets: BudgetLimit[];
  savingsGoals: SavingsGoal[];
  roommateGroups: RoommateGroup[];
  groupMembers: GroupMember[];
  sharedExpenses: SharedExpense[];
  settlements: Settlement[];
  recurringExpenses: RecurringExpense[];
  notifications: AppNotification[];
  messSettings: MessOperationalSettings;
  mealCancellations: MealCancellation[];
  hostelLeaves: HostelLeaveRequest[];
  missedMealFines: MissedMealFine[];
  adminLeaves: HostelLeaveRequest[];
}

export interface CampusCashBackend {
  readonly mode: 'supabase' | 'local';
  getCurrentUser(): Promise<StudentProfile | null>;
  register(input: RegisterInput): Promise<{ profile: StudentProfile; verificationPending?: boolean }>;
  login(email: string, password: string): Promise<StudentProfile>;
  logout(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updateProfile(userId: string, patch: Partial<StudentProfile>): Promise<StudentProfile>;
  deleteAccount(userId: string): Promise<void>;

  loadWorkspace(userId: string): Promise<UserWorkspaceData>;

  // General Transactions
  addTransaction(userId: string, input: AddTransactionInput): Promise<Transaction>;
  updateTransaction(userId: string, id: string, patch: Partial<AddTransactionInput>): Promise<Transaction>;
  deleteTransaction(userId: string, id: string): Promise<void>;

  // Mess Tracker
  updateFoodItemPrice(userId: string, foodItemId: string, newPricePaise: number): Promise<FoodItem>;
  addMessPurchase(userId: string, input: AddMessPurchaseInput): Promise<MessPurchase>;
  addCustomMessPurchase(
    userId: string,
    input: {
      meal_time: MealTime;
      purchased_at: string;
      custom_items: CustomMealLineItem[];
      notes?: string;
      payment_method?: PaymentMethod;
    }
  ): Promise<MessPurchase>;
  updateCustomMessPurchase(
    userId: string,
    id: string,
    patch: {
      meal_time: MealTime;
      purchased_at: string;
      custom_items: CustomMealLineItem[];
      notes: string;
    }
  ): Promise<MessPurchase>;
  updateMessPurchase(
    userId: string,
    id: string,
    patch: { unit_price_paise_snapshot: number; quantity: number; meal_time: MealTime; purchased_at: string; notes: string }
  ): Promise<MessPurchase>;
  deleteMessPurchase(userId: string, id: string): Promise<void>;

  // Operational Status, Tomorrow Cancellations, Leave Calendar & Missed-Meal Fines
  updateMessOperationalSettings(
    userId: string,
    patch: Partial<MessOperationalSettings>
  ): Promise<MessOperationalSettings>;
  saveMealCancellationsForDate(
    userId: string,
    mealDate: string,
    cancelledMeals: MessMealType[]
  ): Promise<MealCancellation[]>;
  submitHostelLeave(
    userId: string,
    input: {
      departure_date: string;
      departure_time: string;
      return_date: string;
      return_time: string;
      reason: string;
    }
  ): Promise<HostelLeaveRequest>;
  updateHostelLeave(
    userId: string,
    id: string,
    patch: {
      departure_date: string;
      departure_time: string;
      return_date: string;
      return_time: string;
      reason: string;
    }
  ): Promise<HostelLeaveRequest>;
  cancelHostelLeave(userId: string, id: string): Promise<HostelLeaveRequest>;
  reviewHostelLeave(
    adminUserId: string,
    id: string,
    status: 'approved' | 'rejected',
    adminNote?: string
  ): Promise<HostelLeaveRequest>;
  evaluateMissedMealFines(userId: string, now?: Date): Promise<MissedMealFine[]>;

  // Evening Snacks Tracker
  addSnackPurchase(userId: string, input: AddSnackPurchaseInput): Promise<SnackPurchase>;
  updateSnackPurchase(
    userId: string,
    id: string,
    patch: { food_name: string; unit_price_paise_snapshot: number; quantity: number; purchased_at: string; notes: string }
  ): Promise<SnackPurchase>;
  deleteSnackPurchase(userId: string, id: string): Promise<void>;

  // Laundry & Hostel Essentials
  addHostelExpense(userId: string, input: AddHostelExpenseInput): Promise<HostelExpense>;
  deleteHostelExpense(userId: string, id: string): Promise<void>;

  // Income
  addIncomeRecord(userId: string, input: AddIncomeInput): Promise<IncomeRecord>;
  deleteIncomeRecord(userId: string, id: string): Promise<void>;

  // Budgets
  upsertBudgetLimit(userId: string, monthKey: string, categorySlug: string, categoryLabel: string, limitPaise: number): Promise<BudgetLimit>;

  // Savings Goals
  addSavingsGoal(
    userId: string,
    input: { name: string; target_amount_paise: number; current_amount_paise: number; target_date: string; category_icon: string }
  ): Promise<SavingsGoal>;
  updateSavingsGoal(userId: string, id: string, patch: Partial<SavingsGoal>): Promise<SavingsGoal>;
  deleteSavingsGoal(userId: string, id: string): Promise<void>;

  // Roommate Splitter
  createRoommateGroup(userId: string, name: string, hostelRoom: string, creatorName: string): Promise<RoommateGroup>;
  joinRoommateGroup(userId: string, inviteCode: string, displayName: string): Promise<string>;
  addGroupMember(
    userId: string,
    groupId: string,
    member: { display_name: string; email: string; roll_number: string }
  ): Promise<GroupMember>;
  addSharedExpense(userId: string, input: AddSharedExpenseInput): Promise<SharedExpense>;
  addSettlement(userId: string, input: AddSettlementInput): Promise<Settlement>;

  // Recurring & Notifications
  addRecurringExpense(
    userId: string,
    input: { title: string; category_name: string; amount_paise: number; cadence: 'weekly' | 'monthly'; next_due_date: string }
  ): Promise<RecurringExpense>;
  deleteRecurringExpense(userId: string, id: string): Promise<void>;
  markNotificationRead(userId: string, id: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;
  pushNotification(
    userId: string,
    input: { type: AppNotification['type']; title: string; message: string }
  ): Promise<AppNotification>;
}

// ============================================================================
// Utilities
// ============================================================================

function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`campuscash-hit-salt::${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(password);
}

function nowIso(): string {
  return new Date().toISOString();
}

// ============================================================================
// Local Sandbox Persistent Backend (for zero-config local execution & testing)
// ============================================================================

const LOCAL_DB_KEY = 'campuscash_hit_db_v1';
const LOCAL_SESSION_KEY = 'campuscash_hit_session_v1';

interface LocalUserAuth {
  id: string;
  email: string;
  passwordHash: string;
}

interface LocalDB {
  authUsers: LocalUserAuth[];
  profiles: StudentProfile[];
  foodItems: FoodItem[];
  transactions: Transaction[];
  incomeRecords: IncomeRecord[];
  messPurchases: MessPurchase[];
  snackPurchases: SnackPurchase[];
  hostelExpenses: HostelExpense[];
  budgets: BudgetLimit[];
  savingsGoals: SavingsGoal[];
  roommateGroups: RoommateGroup[];
  groupMembers: GroupMember[];
  sharedExpenses: SharedExpense[];
  settlements: Settlement[];
  recurringExpenses: RecurringExpense[];
  notifications: AppNotification[];
  messSettings: MessOperationalSettings;
  mealCancellations: MealCancellation[];
  hostelLeaves: HostelLeaveRequest[];
  missedMealFines: MissedMealFine[];
}

function emptyDb(): LocalDB {
  return {
    authUsers: [],
    profiles: [],
    foodItems: [],
    transactions: [],
    incomeRecords: [],
    messPurchases: [],
    snackPurchases: [],
    hostelExpenses: [],
    budgets: [],
    savingsGoals: [],
    roommateGroups: [],
    groupMembers: [],
    sharedExpenses: [],
    settlements: [],
    recurringExpenses: [],
    notifications: [],
    messSettings: { ...DEFAULT_MESS_OPERATIONAL_SETTINGS },
    mealCancellations: [],
    hostelLeaves: [],
    missedMealFines: [],
  };
}

function readLocalDb(): LocalDB {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return emptyDb();
    return { ...emptyDb(), ...JSON.parse(raw) };
  } catch {
    return emptyDb();
  }
}

function writeLocalDb(db: LocalDB): void {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
}

export class LocalSandboxBackend implements CampusCashBackend {
  readonly mode = 'local' as const;

  async getCurrentUser(): Promise<StudentProfile | null> {
    const uid = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!uid) return null;
    const db = readLocalDb();
    return db.profiles.find((p) => p.id === uid) ?? null;
  }

  async register(input: RegisterInput): Promise<{ profile: StudentProfile; verificationPending?: boolean }> {
    const db = readLocalDb();
    const emailNorm = input.email.trim().toLowerCase();
    if (db.authUsers.some((u) => u.email === emailNorm)) {
      throw new Error('An account with this email already exists.');
    }
    const id = uuid();
    const ts = nowIso();
    const passwordHash = await hashPassword(input.password);

    const profile: StudentProfile = {
      id,
      role: input.role ?? 'student',
      full_name: input.full_name.trim(),
      email: emailNorm,
      student_id_roll: input.student_id_roll.trim().toUpperCase(),
      department: input.department,
      academic_year: input.academic_year,
      current_semester: input.current_semester,
      hostel_info: input.hostel_info.trim(),
      avatar_url: input.avatar_url ?? '',
      monthly_pocket_money_paise: Math.max(0, Math.trunc(input.monthly_pocket_money_paise)),
      theme_preference: 'dark',
      institutional_verified: false,
      notification_preferences: {
        low_balance: true,
        budget_limit: true,
        high_spending: true,
        recurring_due: true,
        savings_milestone: true,
        low_balance_threshold_paise: 50000,
      },
      privacy_settings: {
        hide_balances_on_home: false,
        mask_student_roll: true,
      },
      created_at: ts,
      updated_at: ts,
    };

    db.authUsers.push({ id, email: emailNorm, passwordHash });
    db.profiles.push(profile);

    // Provision exact HIT Hostel Mess food items
    for (const item of DEFAULT_MESS_MENU) {
      db.foodItems.push({
        id: uuid(),
        user_id: id,
        module: 'mess',
        slug: item.slug,
        name: item.name,
        category_group: item.categoryGroup,
        default_price_paise: item.defaultPricePaise,
        current_price_paise: item.defaultPricePaise,
        is_system: true,
        sort_order: item.sortOrder,
        created_at: ts,
        updated_at: ts,
      });
    }

    // Seed clean default monthly budget rows (starting with pocket money as total if > 0)
    const monthKey = getMonthKey();
    for (const b of DEFAULT_BUDGET_CATEGORIES) {
      db.budgets.push({
        id: uuid(),
        user_id: id,
        month_key: monthKey,
        category_slug: b.slug,
        category_label: b.label,
        limit_paise: b.slug === 'total' ? profile.monthly_pocket_money_paise : 0,
        created_at: ts,
        updated_at: ts,
      });
    }

    writeLocalDb(db);
    localStorage.setItem(LOCAL_SESSION_KEY, id);
    return { profile };
  }

  async login(email: string, password: string): Promise<StudentProfile> {
    const db = readLocalDb();
    const emailNorm = email.trim().toLowerCase();
    const authUser = db.authUsers.find((u) => u.email === emailNorm);
    if (!authUser) throw new Error('Invalid email or password.');
    const passwordHash = await hashPassword(password);
    if (authUser.passwordHash !== passwordHash) throw new Error('Invalid email or password.');
    const profile = db.profiles.find((p) => p.id === authUser.id);
    if (!profile) throw new Error('Student profile not found.');
    localStorage.setItem(LOCAL_SESSION_KEY, profile.id);
    return profile;
  }

  async logout(): Promise<void> {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  }

  async requestPasswordReset(email: string): Promise<void> {
    const db = readLocalDb();
    const emailNorm = email.trim().toLowerCase();
    if (!db.authUsers.some((u) => u.email === emailNorm)) {
      throw new Error('No student account found for that email address.');
    }
  }

  async updateProfile(userId: string, patch: Partial<StudentProfile>): Promise<StudentProfile> {
    const db = readLocalDb();
    const idx = db.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error('Profile not found');
    const updated: StudentProfile = {
      ...db.profiles[idx],
      ...patch,
      id: userId,
      updated_at: nowIso(),
    };
    db.profiles[idx] = updated;
    writeLocalDb(db);
    return updated;
  }

  async deleteAccount(userId: string): Promise<void> {
    const db = readLocalDb();
    db.authUsers = db.authUsers.filter((u) => u.id !== userId);
    db.profiles = db.profiles.filter((p) => p.id !== userId);
    db.foodItems = db.foodItems.filter((f) => f.user_id !== userId);
    db.transactions = db.transactions.filter((t) => t.user_id !== userId);
    db.incomeRecords = db.incomeRecords.filter((i) => i.user_id !== userId);
    db.messPurchases = db.messPurchases.filter((m) => m.user_id !== userId);
    db.snackPurchases = db.snackPurchases.filter((s) => s.user_id !== userId);
    db.hostelExpenses = db.hostelExpenses.filter((h) => h.user_id !== userId);
    db.budgets = db.budgets.filter((b) => b.user_id !== userId);
    db.savingsGoals = db.savingsGoals.filter((g) => g.user_id !== userId);
    db.recurringExpenses = db.recurringExpenses.filter((r) => r.user_id !== userId);
    db.notifications = db.notifications.filter((n) => n.user_id !== userId);
    db.mealCancellations = db.mealCancellations.filter((c) => c.user_id !== userId);
    db.hostelLeaves = db.hostelLeaves.filter((l) => l.user_id !== userId);
    db.missedMealFines = db.missedMealFines.filter((f) => f.user_id !== userId);
    writeLocalDb(db);
    localStorage.removeItem(LOCAL_SESSION_KEY);
  }

  async loadWorkspace(userId: string): Promise<UserWorkspaceData> {
    const db = readLocalDb();
    const profile = db.profiles.find((p) => p.id === userId);
    if (!profile) throw new Error('Profile not found');

    // Sync any newly introduced HIT mess items & uncustomized default menu prices
    const previousDefaults: Record<string, number> = {
      veg_thali: 5000,
      normal_fish_thali: 6500,
      special_fish_thali: 8500,
      biryani: 11000,
      fried_rice: 8000,
    };
    let catalogChanged = false;
    const ts = nowIso();
    for (const def of DEFAULT_MESS_MENU) {
      const existing = db.foodItems.find((f) => f.user_id === userId && f.module === 'mess' && f.slug === def.slug);
      if (!existing) {
        db.foodItems.push({
          id: uuid(),
          user_id: userId,
          module: 'mess',
          slug: def.slug,
          name: def.name,
          category_group: def.categoryGroup,
          default_price_paise: def.defaultPricePaise,
          current_price_paise: def.defaultPricePaise,
          is_system: true,
          sort_order: def.sortOrder,
          created_at: ts,
          updated_at: ts,
        });
        catalogChanged = true;
      } else {
        const prevDef = previousDefaults[def.slug];
        if (
          prevDef !== undefined &&
          existing.default_price_paise === prevDef &&
          existing.current_price_paise === prevDef
        ) {
          existing.default_price_paise = def.defaultPricePaise;
          existing.current_price_paise = def.defaultPricePaise;
          existing.sort_order = def.sortOrder;
          existing.updated_at = ts;
          catalogChanged = true;
        } else if (existing.sort_order !== def.sortOrder) {
          existing.sort_order = def.sortOrder;
          catalogChanged = true;
        }
      }
    }
    if (catalogChanged) writeLocalDb(db);

    const myGroupIds = new Set(
      db.groupMembers.filter((m) => m.user_id === userId).map((m) => m.group_id)
    );
    for (const g of db.roommateGroups) {
      if (g.created_by === userId) myGroupIds.add(g.id);
    }

    return {
      profile,
      foodItems: db.foodItems.filter((f) => f.user_id === userId).sort((a, b) => a.sort_order - b.sort_order),
      transactions: db.transactions
        .filter((t) => t.user_id === userId)
        .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime()),
      incomeRecords: db.incomeRecords
        .filter((i) => i.user_id === userId)
        .sort((a, b) => b.received_date.localeCompare(a.received_date)),
      messPurchases: db.messPurchases
        .filter((m) => m.user_id === userId)
        .sort((a, b) => new Date(b.purchased_at).getTime() - new Date(a.purchased_at).getTime()),
      snackPurchases: db.snackPurchases
        .filter((s) => s.user_id === userId)
        .sort((a, b) => new Date(b.purchased_at).getTime() - new Date(a.purchased_at).getTime()),
      hostelExpenses: db.hostelExpenses
        .filter((h) => h.user_id === userId)
        .sort((a, b) => new Date(b.purchased_at).getTime() - new Date(a.purchased_at).getTime()),
      budgets: db.budgets.filter((b) => b.user_id === userId),
      savingsGoals: db.savingsGoals.filter((g) => g.user_id === userId),
      roommateGroups: db.roommateGroups.filter((g) => myGroupIds.has(g.id)),
      groupMembers: db.groupMembers.filter((m) => myGroupIds.has(m.group_id)),
      sharedExpenses: db.sharedExpenses
        .filter((e) => myGroupIds.has(e.group_id))
        .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime()),
      settlements: db.settlements
        .filter((s) => myGroupIds.has(s.group_id))
        .sort((a, b) => new Date(b.settled_at).getTime() - new Date(a.settled_at).getTime()),
      recurringExpenses: db.recurringExpenses.filter((r) => r.user_id === userId),
      notifications: db.notifications
        .filter((n) => n.user_id === userId)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
      messSettings: db.messSettings ?? { ...DEFAULT_MESS_OPERATIONAL_SETTINGS },
      mealCancellations: db.mealCancellations.filter((c) => c.user_id === userId),
      hostelLeaves: db.hostelLeaves
        .filter((l) => l.user_id === userId)
        .sort((a, b) => b.departure_date.localeCompare(a.departure_date)),
      missedMealFines: db.missedMealFines
        .filter((f) => f.user_id === userId)
        .sort((a, b) => b.meal_date.localeCompare(a.meal_date)),
      adminLeaves:
        profile.role === 'admin'
          ? [...db.hostelLeaves].sort((a, b) => b.created_at.localeCompare(a.created_at))
          : [],
    };
  }

  async addTransaction(userId: string, input: AddTransactionInput): Promise<Transaction> {
    if (input.amount_paise <= 0) throw new Error('Amount must be greater than ₹0');
    const db = readLocalDb();
    const ts = nowIso();
    const tx: Transaction = {
      id: uuid(),
      user_id: userId,
      type: input.type,
      category_id: null,
      category_name: input.category_name,
      category_group: input.category_group,
      description: input.description.trim(),
      amount_paise: Math.trunc(input.amount_paise),
      occurred_at: input.occurred_at,
      payment_method: input.payment_method,
      notes: input.notes?.trim() ?? '',
      receipt_url: input.receipt_url ?? '',
      source_module: 'general',
      source_record_id: null,
      created_at: ts,
      updated_at: ts,
    };
    db.transactions.push(tx);
    writeLocalDb(db);
    return tx;
  }

  async updateTransaction(userId: string, id: string, patch: Partial<AddTransactionInput>): Promise<Transaction> {
    const db = readLocalDb();
    const idx = db.transactions.findIndex((t) => t.id === id && t.user_id === userId);
    if (idx === -1) throw new Error('Transaction not found');
    const updated: Transaction = {
      ...db.transactions[idx],
      ...patch,
      amount_paise: patch.amount_paise !== undefined ? Math.trunc(patch.amount_paise) : db.transactions[idx].amount_paise,
      updated_at: nowIso(),
    };
    db.transactions[idx] = updated;
    writeLocalDb(db);
    return updated;
  }

  async deleteTransaction(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    const tx = db.transactions.find((t) => t.id === id && t.user_id === userId);
    if (!tx) return;
    db.transactions = db.transactions.filter((t) => !(t.id === id && t.user_id === userId));
    // Maintain referential consistency across linked records
    db.messPurchases = db.messPurchases.filter((m) => m.transaction_id !== id);
    db.snackPurchases = db.snackPurchases.filter((s) => s.transaction_id !== id);
    db.hostelExpenses = db.hostelExpenses.filter((h) => h.transaction_id !== id);
    db.incomeRecords = db.incomeRecords.filter((i) => i.transaction_id !== id);
    writeLocalDb(db);
  }

  async updateFoodItemPrice(userId: string, foodItemId: string, newPricePaise: number): Promise<FoodItem> {
    if (newPricePaise <= 0) throw new Error('Price must be positive');
    const db = readLocalDb();
    const idx = db.foodItems.findIndex((f) => f.id === foodItemId && f.user_id === userId);
    if (idx === -1) throw new Error('Mess menu item not found');
    // IMPORTANT: Never modifies historical mess_purchases or transactions!
    const updated: FoodItem = {
      ...db.foodItems[idx],
      current_price_paise: Math.trunc(newPricePaise),
      updated_at: nowIso(),
    };
    db.foodItems[idx] = updated;
    writeLocalDb(db);
    return updated;
  }

  async addMessPurchase(userId: string, input: AddMessPurchaseInput): Promise<MessPurchase> {
    if (input.unit_price_paise <= 0 || input.quantity <= 0) {
      throw new Error('Price and quantity must be positive');
    }
    const db = readLocalDb();
    const food = db.foodItems.find((f) => f.id === input.food_item_id && f.user_id === userId);
    if (!food) throw new Error('Selected mess item not found');

    const ts = nowIso();
    const total = multiplyPaise(input.unit_price_paise, input.quantity);
    const txId = uuid();
    const messId = uuid();

    const tx: Transaction = {
      id: txId,
      user_id: userId,
      type: 'expense',
      category_id: null,
      category_name: 'Hostel Mess',
      category_group: 'FOOD',
      description: input.quantity > 1 ? `${food.name} × ${input.quantity}` : food.name,
      amount_paise: total,
      occurred_at: input.purchased_at,
      payment_method: input.payment_method ?? 'UPI',
      notes: input.notes?.trim() ?? '',
      receipt_url: '',
      source_module: 'mess',
      source_record_id: messId,
      created_at: ts,
      updated_at: ts,
    };

    const mess: MessPurchase = {
      id: messId,
      user_id: userId,
      food_item_id: food.id,
      item_slug: food.slug,
      item_name_snapshot: food.name,
      unit_price_paise_snapshot: Math.trunc(input.unit_price_paise),
      quantity: Math.trunc(input.quantity),
      total_paise: total,
      meal_time: input.meal_time,
      purchased_at: input.purchased_at,
      notes: input.notes?.trim() ?? '',
      transaction_id: txId,
      created_at: ts,
      updated_at: ts,
    };

    db.transactions.push(tx);
    db.messPurchases.push(mess);
    writeLocalDb(db);
    return mess;
  }

  async updateMessPurchase(
    userId: string,
    id: string,
    patch: { unit_price_paise_snapshot: number; quantity: number; meal_time: MealTime; purchased_at: string; notes: string }
  ): Promise<MessPurchase> {
    const db = readLocalDb();
    const idx = db.messPurchases.findIndex((m) => m.id === id && m.user_id === userId);
    if (idx === -1) throw new Error('Mess purchase not found');
    const existing = db.messPurchases[idx];
    const total = multiplyPaise(patch.unit_price_paise_snapshot, patch.quantity);
    const updated: MessPurchase = {
      ...existing,
      unit_price_paise_snapshot: Math.trunc(patch.unit_price_paise_snapshot),
      quantity: Math.trunc(patch.quantity),
      total_paise: total,
      meal_time: patch.meal_time,
      purchased_at: patch.purchased_at,
      notes: patch.notes,
      updated_at: nowIso(),
    };
    db.messPurchases[idx] = updated;

    if (existing.transaction_id) {
      const txIdx = db.transactions.findIndex((t) => t.id === existing.transaction_id && t.user_id === userId);
      if (txIdx !== -1) {
        db.transactions[txIdx] = {
          ...db.transactions[txIdx],
          description: updated.quantity > 1 ? `${updated.item_name_snapshot} × ${updated.quantity}` : updated.item_name_snapshot,
          amount_paise: total,
          occurred_at: updated.purchased_at,
          notes: updated.notes,
          updated_at: nowIso(),
        };
      }
    }
    writeLocalDb(db);
    return updated;
  }

  async deleteMessPurchase(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    const target = db.messPurchases.find((m) => m.id === id && m.user_id === userId);
    if (!target) return;
    db.messPurchases = db.messPurchases.filter((m) => !(m.id === id && m.user_id === userId));
    if (target.transaction_id) {
      db.transactions = db.transactions.filter((t) => !(t.id === target.transaction_id && t.user_id === userId));
    }
    writeLocalDb(db);
  }

  async addSnackPurchase(userId: string, input: AddSnackPurchaseInput): Promise<SnackPurchase> {
    if (!input.food_name.trim() || input.unit_price_paise <= 0 || input.quantity <= 0) {
      throw new Error('Food name, price, and quantity are required');
    }
    const db = readLocalDb();
    const ts = nowIso();
    const total = multiplyPaise(input.unit_price_paise, input.quantity);
    const txId = uuid();
    const snackId = uuid();
    const cleanName = input.food_name.trim();

    db.transactions.push({
      id: txId,
      user_id: userId,
      type: 'expense',
      category_id: null,
      category_name: 'Evening Snacks',
      category_group: 'FOOD',
      description: input.quantity > 1 ? `${cleanName} × ${input.quantity}` : cleanName,
      amount_paise: total,
      occurred_at: input.purchased_at,
      payment_method: input.payment_method ?? 'UPI',
      notes: input.notes?.trim() ?? '',
      receipt_url: '',
      source_module: 'snack',
      source_record_id: snackId,
      created_at: ts,
      updated_at: ts,
    });

    const snack: SnackPurchase = {
      id: snackId,
      user_id: userId,
      food_name: cleanName,
      unit_price_paise_snapshot: Math.trunc(input.unit_price_paise),
      quantity: Math.trunc(input.quantity),
      total_paise: total,
      purchased_at: input.purchased_at,
      notes: input.notes?.trim() ?? '',
      transaction_id: txId,
      created_at: ts,
      updated_at: ts,
    };

    db.snackPurchases.push(snack);
    writeLocalDb(db);
    return snack;
  }

  async updateSnackPurchase(
    userId: string,
    id: string,
    patch: { food_name: string; unit_price_paise_snapshot: number; quantity: number; purchased_at: string; notes: string }
  ): Promise<SnackPurchase> {
    const db = readLocalDb();
    const idx = db.snackPurchases.findIndex((s) => s.id === id && s.user_id === userId);
    if (idx === -1) throw new Error('Snack entry not found');
    const existing = db.snackPurchases[idx];
    const total = multiplyPaise(patch.unit_price_paise_snapshot, patch.quantity);
    const updated: SnackPurchase = {
      ...existing,
      food_name: patch.food_name.trim(),
      unit_price_paise_snapshot: Math.trunc(patch.unit_price_paise_snapshot),
      quantity: Math.trunc(patch.quantity),
      total_paise: total,
      purchased_at: patch.purchased_at,
      notes: patch.notes,
      updated_at: nowIso(),
    };
    db.snackPurchases[idx] = updated;

    if (existing.transaction_id) {
      const txIdx = db.transactions.findIndex((t) => t.id === existing.transaction_id && t.user_id === userId);
      if (txIdx !== -1) {
        db.transactions[txIdx] = {
          ...db.transactions[txIdx],
          description: updated.quantity > 1 ? `${updated.food_name} × ${updated.quantity}` : updated.food_name,
          amount_paise: total,
          occurred_at: updated.purchased_at,
          notes: updated.notes,
          updated_at: nowIso(),
        };
      }
    }
    writeLocalDb(db);
    return updated;
  }

  async deleteSnackPurchase(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    const target = db.snackPurchases.find((s) => s.id === id && s.user_id === userId);
    if (!target) return;
    db.snackPurchases = db.snackPurchases.filter((s) => !(s.id === id && s.user_id === userId));
    if (target.transaction_id) {
      db.transactions = db.transactions.filter((t) => !(t.id === target.transaction_id && t.user_id === userId));
    }
    writeLocalDb(db);
  }

  async addHostelExpense(userId: string, input: AddHostelExpenseInput): Promise<HostelExpense> {
    if (input.amount_paise <= 0) throw new Error('Amount must be positive');
    const db = readLocalDb();
    const ts = nowIso();
    const txId = uuid();
    const heId = uuid();
    const label = input.custom_name.trim() || input.item_type;
    const categoryName =
      input.item_type === 'Laundry' ||
      input.item_type === 'Ironing' ||
      input.item_type === 'Cleaning Supplies' ||
      input.item_type === 'Drinking Water'
        ? input.item_type
        : input.item_type === 'Other Essentials'
        ? 'Other Essentials'
        : 'Toiletries';

    db.transactions.push({
      id: txId,
      user_id: userId,
      type: 'expense',
      category_id: null,
      category_name: categoryName,
      category_group: 'HOSTEL',
      description: label,
      amount_paise: Math.trunc(input.amount_paise),
      occurred_at: input.purchased_at,
      payment_method: input.payment_method ?? 'UPI',
      notes: input.notes?.trim() ?? '',
      receipt_url: '',
      source_module: 'hostel',
      source_record_id: heId,
      created_at: ts,
      updated_at: ts,
    });

    const he: HostelExpense = {
      id: heId,
      user_id: userId,
      item_type: input.item_type,
      custom_name: label,
      amount_paise: Math.trunc(input.amount_paise),
      purchased_at: input.purchased_at,
      notes: input.notes?.trim() ?? '',
      transaction_id: txId,
      created_at: ts,
      updated_at: ts,
    };

    db.hostelExpenses.push(he);
    writeLocalDb(db);
    return he;
  }

  async deleteHostelExpense(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    const target = db.hostelExpenses.find((h) => h.id === id && h.user_id === userId);
    if (!target) return;
    db.hostelExpenses = db.hostelExpenses.filter((h) => !(h.id === id && h.user_id === userId));
    if (target.transaction_id) {
      db.transactions = db.transactions.filter((t) => !(t.id === target.transaction_id && t.user_id === userId));
    }
    writeLocalDb(db);
  }

  async addIncomeRecord(userId: string, input: AddIncomeInput): Promise<IncomeRecord> {
    if (input.amount_paise <= 0) throw new Error('Income amount must be positive');
    const db = readLocalDb();
    const ts = nowIso();
    const txId = uuid();
    const incId = uuid();
    const isTransfer = input.is_internal_transfer || input.source === 'transfer';

    db.transactions.push({
      id: txId,
      user_id: userId,
      type: isTransfer ? 'transfer' : 'income',
      category_id: null,
      category_name: isTransfer ? 'Account Transfer' : input.source.replace('_', ' '),
      category_group: isTransfer ? 'TRANSFER' : 'INCOME',
      description: input.title.trim(),
      amount_paise: Math.trunc(input.amount_paise),
      occurred_at: `${input.received_date}T12:00:00.000Z`,
      payment_method: input.payment_method ?? 'Bank Transfer',
      notes: input.notes?.trim() ?? '',
      receipt_url: '',
      source_module: 'income',
      source_record_id: incId,
      created_at: ts,
      updated_at: ts,
    });

    const inc: IncomeRecord = {
      id: incId,
      user_id: userId,
      transaction_id: txId,
      source: input.source,
      title: input.title.trim(),
      amount_paise: Math.trunc(input.amount_paise),
      received_date: input.received_date,
      account_name: input.account_name.trim() || 'Primary UPI',
      is_internal_transfer: isTransfer,
      notes: input.notes?.trim() ?? '',
      created_at: ts,
      updated_at: ts,
    };

    db.incomeRecords.push(inc);
    writeLocalDb(db);
    return inc;
  }

  async deleteIncomeRecord(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    const target = db.incomeRecords.find((i) => i.id === id && i.user_id === userId);
    if (!target) return;
    db.incomeRecords = db.incomeRecords.filter((i) => !(i.id === id && i.user_id === userId));
    if (target.transaction_id) {
      db.transactions = db.transactions.filter((t) => !(t.id === target.transaction_id && t.user_id === userId));
    }
    writeLocalDb(db);
  }

  async upsertBudgetLimit(
    userId: string,
    monthKey: string,
    categorySlug: string,
    categoryLabel: string,
    limitPaise: number
  ): Promise<BudgetLimit> {
    const db = readLocalDb();
    const ts = nowIso();
    const idx = db.budgets.findIndex(
      (b) => b.user_id === userId && b.month_key === monthKey && b.category_slug === categorySlug
    );
    if (idx !== -1) {
      const updated: BudgetLimit = {
        ...db.budgets[idx],
        category_label: categoryLabel,
        limit_paise: Math.max(0, Math.trunc(limitPaise)),
        updated_at: ts,
      };
      db.budgets[idx] = updated;
      writeLocalDb(db);
      return updated;
    }
    const created: BudgetLimit = {
      id: uuid(),
      user_id: userId,
      month_key: monthKey,
      category_slug: categorySlug,
      category_label: categoryLabel,
      limit_paise: Math.max(0, Math.trunc(limitPaise)),
      created_at: ts,
      updated_at: ts,
    };
    db.budgets.push(created);
    writeLocalDb(db);
    return created;
  }

  async addSavingsGoal(
    userId: string,
    input: { name: string; target_amount_paise: number; current_amount_paise: number; target_date: string; category_icon: string }
  ): Promise<SavingsGoal> {
    const db = readLocalDb();
    const ts = nowIso();
    const goal: SavingsGoal = {
      id: uuid(),
      user_id: userId,
      name: input.name.trim(),
      target_amount_paise: Math.trunc(input.target_amount_paise),
      current_amount_paise: Math.max(0, Math.trunc(input.current_amount_paise)),
      target_date: input.target_date,
      category_icon: input.category_icon,
      created_at: ts,
      updated_at: ts,
    };
    db.savingsGoals.push(goal);
    writeLocalDb(db);
    return goal;
  }

  async updateSavingsGoal(userId: string, id: string, patch: Partial<SavingsGoal>): Promise<SavingsGoal> {
    const db = readLocalDb();
    const idx = db.savingsGoals.findIndex((g) => g.id === id && g.user_id === userId);
    if (idx === -1) throw new Error('Goal not found');
    const updated: SavingsGoal = {
      ...db.savingsGoals[idx],
      ...patch,
      updated_at: nowIso(),
    };
    db.savingsGoals[idx] = updated;
    writeLocalDb(db);
    return updated;
  }

  async deleteSavingsGoal(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    db.savingsGoals = db.savingsGoals.filter((g) => !(g.id === id && g.user_id === userId));
    writeLocalDb(db);
  }

  async createRoommateGroup(userId: string, name: string, hostelRoom: string, creatorName: string): Promise<RoommateGroup> {
    const db = readLocalDb();
    const ts = nowIso();
    const groupId = uuid();
    const inviteCode = Math.random().toString(16).slice(2, 10);
    const group: RoommateGroup = {
      id: groupId,
      created_by: userId,
      name: name.trim(),
      hostel_room: hostelRoom.trim(),
      invite_code: inviteCode,
      created_at: ts,
      updated_at: ts,
    };
    db.roommateGroups.push(group);
    db.groupMembers.push({
      id: uuid(),
      group_id: groupId,
      user_id: userId,
      display_name: creatorName.trim() || 'You',
      email: '',
      roll_number: '',
      role: 'admin',
      status: 'active',
      created_at: ts,
    });
    writeLocalDb(db);
    return group;
  }

  async joinRoommateGroup(userId: string, inviteCode: string, displayName: string): Promise<string> {
    const db = readLocalDb();
    const group = db.roommateGroups.find((g) => g.invite_code.toLowerCase() === inviteCode.trim().toLowerCase());
    if (!group) throw new Error('Invite code not found.');
    if (!db.groupMembers.some((m) => m.group_id === group.id && m.user_id === userId)) {
      db.groupMembers.push({
        id: uuid(),
        group_id: group.id,
        user_id: userId,
        display_name: displayName.trim() || 'HIT Student',
        email: '',
        roll_number: '',
        role: 'member',
        status: 'active',
        created_at: nowIso(),
      });
      writeLocalDb(db);
    }
    return group.id;
  }

  async addGroupMember(
    userId: string,
    groupId: string,
    member: { display_name: string; email: string; roll_number: string }
  ): Promise<GroupMember> {
    const db = readLocalDb();
    const isAuthorized = db.groupMembers.some((m) => m.group_id === groupId && m.user_id === userId);
    if (!isAuthorized) throw new Error('Not authorized to add members to this group.');
    const gm: GroupMember = {
      id: uuid(),
      group_id: groupId,
      user_id: null,
      display_name: member.display_name.trim(),
      email: member.email.trim().toLowerCase(),
      roll_number: member.roll_number.trim().toUpperCase(),
      role: 'member',
      status: member.email ? 'invited' : 'active',
      created_at: nowIso(),
    };
    db.groupMembers.push(gm);
    writeLocalDb(db);
    return gm;
  }

  async addSharedExpense(userId: string, input: AddSharedExpenseInput): Promise<SharedExpense> {
    const db = readLocalDb();
    const isMember = db.groupMembers.some((m) => m.group_id === input.group_id && m.user_id === userId);
    if (!isMember) throw new Error('Not authorized for this roommate group.');
    if (!validateSplitsSum(input.total_amount_paise, input.splits)) {
      throw new Error('Split amounts must exactly equal the total shared expense.');
    }
    const ts = nowIso();
    const expId = uuid();
    const expense: SharedExpense = {
      id: expId,
      group_id: input.group_id,
      paid_by_member_id: input.paid_by_member_id,
      created_by_user_id: userId,
      title: input.title.trim(),
      total_amount_paise: Math.trunc(input.total_amount_paise),
      split_mode: input.split_mode,
      occurred_at: input.occurred_at,
      notes: input.notes?.trim() ?? '',
      splits: input.splits.map((s) => ({
        id: uuid(),
        shared_expense_id: expId,
        member_id: s.member_id,
        share_amount_paise: Math.trunc(s.share_amount_paise),
      })),
      created_at: ts,
      updated_at: ts,
    };
    db.sharedExpenses.push(expense);
    writeLocalDb(db);
    return expense;
  }

  async addSettlement(userId: string, input: AddSettlementInput): Promise<Settlement> {
    if (input.amount_paise <= 0) throw new Error('Settlement amount must be positive');
    if (input.from_member_id === input.to_member_id) throw new Error('Payer and receiver cannot be the same member');
    const db = readLocalDb();
    const isMember = db.groupMembers.some((m) => m.group_id === input.group_id && m.user_id === userId);
    if (!isMember) throw new Error('Not authorized for this roommate group.');
    const ts = nowIso();
    let txId: string | null = null;
    if (input.record_personal_tx) {
      txId = uuid();
      const fromName = db.groupMembers.find((m) => m.id === input.from_member_id)?.display_name ?? 'Roommate';
      const toName = db.groupMembers.find((m) => m.id === input.to_member_id)?.display_name ?? 'Roommate';
      db.transactions.push({
        id: txId,
        user_id: userId,
        type: 'settlement',
        category_id: null,
        category_name: 'Roommate Settlement',
        category_group: 'SETTLEMENT',
        description: `Settled: ${fromName} → ${toName}`,
        amount_paise: Math.trunc(input.amount_paise),
        occurred_at: input.settled_at,
        payment_method: 'UPI',
        notes: input.notes?.trim() ?? '',
        receipt_url: '',
        source_module: 'split',
        source_record_id: null,
        created_at: ts,
        updated_at: ts,
      });
    }
    const settlement: Settlement = {
      id: uuid(),
      group_id: input.group_id,
      from_member_id: input.from_member_id,
      to_member_id: input.to_member_id,
      amount_paise: Math.trunc(input.amount_paise),
      settled_at: input.settled_at,
      notes: input.notes?.trim() ?? '',
      created_by_user_id: userId,
      transaction_id: txId,
      created_at: ts,
    };
    db.settlements.push(settlement);
    writeLocalDb(db);
    return settlement;
  }

  async addRecurringExpense(
    userId: string,
    input: { title: string; category_name: string; amount_paise: number; cadence: 'weekly' | 'monthly'; next_due_date: string }
  ): Promise<RecurringExpense> {
    const db = readLocalDb();
    const ts = nowIso();
    const rec: RecurringExpense = {
      id: uuid(),
      user_id: userId,
      title: input.title.trim(),
      category_name: input.category_name,
      amount_paise: Math.trunc(input.amount_paise),
      cadence: input.cadence,
      next_due_date: input.next_due_date,
      active: true,
      created_at: ts,
      updated_at: ts,
    };
    db.recurringExpenses.push(rec);
    writeLocalDb(db);
    return rec;
  }

  async deleteRecurringExpense(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    db.recurringExpenses = db.recurringExpenses.filter((r) => !(r.id === id && r.user_id === userId));
    writeLocalDb(db);
  }

  async markNotificationRead(userId: string, id: string): Promise<void> {
    const db = readLocalDb();
    const idx = db.notifications.findIndex((n) => n.id === id && n.user_id === userId);
    if (idx !== -1) {
      db.notifications[idx].is_read = true;
      writeLocalDb(db);
    }
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    const db = readLocalDb();
    for (const n of db.notifications) {
      if (n.user_id === userId) n.is_read = true;
    }
    writeLocalDb(db);
  }

  async pushNotification(
    userId: string,
    input: { type: AppNotification['type']; title: string; message: string }
  ): Promise<AppNotification> {
    const db = readLocalDb();
    const item: AppNotification = {
      id: uuid(),
      user_id: userId,
      type: input.type,
      title: input.title,
      message: input.message,
      is_read: false,
      created_at: nowIso(),
    };
    db.notifications.push(item);
    writeLocalDb(db);
    return item;
  }

  async addCustomMessPurchase(
    userId: string,
    input: {
      meal_time: MealTime;
      purchased_at: string;
      custom_items: CustomMealLineItem[];
      notes?: string;
      payment_method?: PaymentMethod;
    }
  ): Promise<MessPurchase> {
    const cleanItems = input.custom_items
      .map((i) => ({
        name: i.name.trim(),
        price_paise: Math.trunc(i.price_paise),
        quantity: Math.max(1, Math.trunc(i.quantity)),
      }))
      .filter((i) => i.name.length > 0 && i.price_paise > 0);
    if (cleanItems.length === 0) {
      throw new Error('Add at least one food item with a valid price.');
    }

    const db = readLocalDb();
    const ts = nowIso();
    const txId = uuid();
    const messId = uuid();
    const total = sumPaise(cleanItems.map((i) => multiplyPaise(i.price_paise, i.quantity)));
    const summary = cleanItems.map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name)).join(', ');
    const mealLabel = MESS_MEAL_TYPES.find((m) => m.id === input.meal_time)?.label ?? 'Mess Meal';

    db.transactions.push({
      id: txId,
      user_id: userId,
      type: 'expense',
      category_id: null,
      category_name: 'Hostel Mess',
      category_group: 'FOOD',
      description: `${mealLabel}: ${summary}`,
      amount_paise: total,
      occurred_at: input.purchased_at,
      payment_method: input.payment_method ?? 'UPI',
      notes: input.notes?.trim() ?? '',
      receipt_url: '',
      source_module: 'mess',
      source_record_id: messId,
      created_at: ts,
      updated_at: ts,
    });

    const mess: MessPurchase = {
      id: messId,
      user_id: userId,
      food_item_id: null,
      item_slug: `custom_${input.meal_time}`,
      item_name_snapshot: summary,
      unit_price_paise_snapshot: total,
      quantity: 1,
      total_paise: total,
      meal_time: input.meal_time,
      purchased_at: input.purchased_at,
      notes: input.notes?.trim() ?? '',
      transaction_id: txId,
      custom_items: cleanItems,
      is_custom: true,
      created_at: ts,
      updated_at: ts,
    };

    db.messPurchases.push(mess);
    writeLocalDb(db);
    return mess;
  }

  async updateCustomMessPurchase(
    userId: string,
    id: string,
    patch: {
      meal_time: MealTime;
      purchased_at: string;
      custom_items: CustomMealLineItem[];
      notes: string;
    }
  ): Promise<MessPurchase> {
    const cleanItems = patch.custom_items
      .map((i) => ({
        name: i.name.trim(),
        price_paise: Math.trunc(i.price_paise),
        quantity: Math.max(1, Math.trunc(i.quantity)),
      }))
      .filter((i) => i.name.length > 0 && i.price_paise > 0);
    if (cleanItems.length === 0) throw new Error('At least one valid item is required.');

    const db = readLocalDb();
    const idx = db.messPurchases.findIndex((m) => m.id === id && m.user_id === userId);
    if (idx === -1) throw new Error('Mess entry not found');
    const existing = db.messPurchases[idx];
    const total = sumPaise(cleanItems.map((i) => multiplyPaise(i.price_paise, i.quantity)));
    const summary = cleanItems.map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name)).join(', ');
    const mealLabel = MESS_MEAL_TYPES.find((m) => m.id === patch.meal_time)?.label ?? 'Mess Meal';

    const updated: MessPurchase = {
      ...existing,
      item_slug: `custom_${patch.meal_time}`,
      item_name_snapshot: summary,
      unit_price_paise_snapshot: total,
      quantity: 1,
      total_paise: total,
      meal_time: patch.meal_time,
      purchased_at: patch.purchased_at,
      notes: patch.notes,
      custom_items: cleanItems,
      is_custom: true,
      updated_at: nowIso(),
    };
    db.messPurchases[idx] = updated;

    if (existing.transaction_id) {
      const txIdx = db.transactions.findIndex((t) => t.id === existing.transaction_id && t.user_id === userId);
      if (txIdx !== -1) {
        db.transactions[txIdx] = {
          ...db.transactions[txIdx],
          description: `${mealLabel}: ${summary}`,
          amount_paise: total,
          occurred_at: patch.purchased_at,
          notes: patch.notes,
          updated_at: nowIso(),
        };
      }
    }
    writeLocalDb(db);
    return updated;
  }

  async updateMessOperationalSettings(
    userId: string,
    patch: Partial<MessOperationalSettings>
  ): Promise<MessOperationalSettings> {
    const db = readLocalDb();
    const actor = db.profiles.find((p) => p.id === userId);
    if (!actor || actor.role !== 'admin') {
      throw new Error('Only mess administrators can update operational settings.');
    }
    db.messSettings = {
      ...(db.messSettings ?? DEFAULT_MESS_OPERATIONAL_SETTINGS),
      ...patch,
      id: 1,
      updated_by: userId,
      updated_at: nowIso(),
    };
    writeLocalDb(db);
    return db.messSettings;
  }

  async saveMealCancellationsForDate(
    userId: string,
    mealDate: string,
    cancelledMeals: MessMealType[]
  ): Promise<MealCancellation[]> {
    const db = readLocalDb();
    const ts = nowIso();
    const activeSet = new Set(cancelledMeals);

    for (const m of MESS_MEAL_TYPES) {
      const idx = db.mealCancellations.findIndex(
        (c) => c.user_id === userId && c.meal_date === mealDate && c.meal_type === m.id
      );
      const nextStatus: 'active' | 'reverted' = activeSet.has(m.id) ? 'active' : 'reverted';
      if (idx !== -1) {
        db.mealCancellations[idx] = {
          ...db.mealCancellations[idx],
          status: nextStatus,
          updated_at: ts,
        };
      } else if (nextStatus === 'active') {
        db.mealCancellations.push({
          id: uuid(),
          user_id: userId,
          meal_date: mealDate,
          meal_type: m.id,
          status: 'active',
          created_at: ts,
          updated_at: ts,
        });
      }
    }
    writeLocalDb(db);
    return db.mealCancellations.filter((c) => c.user_id === userId && c.meal_date === mealDate);
  }

  async submitHostelLeave(
    userId: string,
    input: {
      departure_date: string;
      departure_time: string;
      return_date: string;
      return_time: string;
      reason: string;
    }
  ): Promise<HostelLeaveRequest> {
    const dep = `${input.departure_date}T${input.departure_time}`;
    const ret = `${input.return_date}T${input.return_time}`;
    if (!input.departure_date || !input.return_date || ret <= dep) {
      throw new Error('Return date & time must be after departure date & time.');
    }
    const db = readLocalDb();
    const profile = db.profiles.find((p) => p.id === userId);
    if (!profile) throw new Error('Profile not found');
    const ts = nowIso();
    const leave: HostelLeaveRequest = {
      id: uuid(),
      user_id: userId,
      student_name: profile.full_name,
      student_roll: profile.student_id_roll,
      departure_date: input.departure_date,
      departure_time: input.departure_time,
      return_date: input.return_date,
      return_time: input.return_time,
      reason: input.reason.trim(),
      status: 'pending',
      admin_note: '',
      reviewed_by: null,
      reviewed_at: null,
      created_at: ts,
      updated_at: ts,
    };
    db.hostelLeaves.push(leave);
    writeLocalDb(db);
    return leave;
  }

  async updateHostelLeave(
    userId: string,
    id: string,
    patch: {
      departure_date: string;
      departure_time: string;
      return_date: string;
      return_time: string;
      reason: string;
    }
  ): Promise<HostelLeaveRequest> {
    const dep = `${patch.departure_date}T${patch.departure_time}`;
    const ret = `${patch.return_date}T${patch.return_time}`;
    if (ret <= dep) throw new Error('Return date & time must be after departure date & time.');
    const db = readLocalDb();
    const idx = db.hostelLeaves.findIndex((l) => l.id === id && l.user_id === userId);
    if (idx === -1) throw new Error('Leave request not found');
    if (db.hostelLeaves[idx].status !== 'pending') {
      throw new Error('Only pending leave requests can be edited.');
    }
    const updated: HostelLeaveRequest = {
      ...db.hostelLeaves[idx],
      departure_date: patch.departure_date,
      departure_time: patch.departure_time,
      return_date: patch.return_date,
      return_time: patch.return_time,
      reason: patch.reason.trim(),
      updated_at: nowIso(),
    };
    db.hostelLeaves[idx] = updated;
    writeLocalDb(db);
    return updated;
  }

  async cancelHostelLeave(userId: string, id: string): Promise<HostelLeaveRequest> {
    const db = readLocalDb();
    const idx = db.hostelLeaves.findIndex((l) => l.id === id && l.user_id === userId);
    if (idx === -1) throw new Error('Leave request not found');
    if (db.hostelLeaves[idx].status === 'cancelled') return db.hostelLeaves[idx];
    const updated: HostelLeaveRequest = {
      ...db.hostelLeaves[idx],
      status: 'cancelled',
      updated_at: nowIso(),
    };
    db.hostelLeaves[idx] = updated;
    writeLocalDb(db);
    return updated;
  }

  async reviewHostelLeave(
    adminUserId: string,
    id: string,
    status: 'approved' | 'rejected',
    adminNote = ''
  ): Promise<HostelLeaveRequest> {
    const db = readLocalDb();
    const actor = db.profiles.find((p) => p.id === adminUserId);
    if (!actor || actor.role !== 'admin') {
      throw new Error('Only mess administrators can review leave requests.');
    }
    const idx = db.hostelLeaves.findIndex((l) => l.id === id);
    if (idx === -1) throw new Error('Leave request not found');
    const ts = nowIso();
    const updated: HostelLeaveRequest = {
      ...db.hostelLeaves[idx],
      status,
      admin_note: adminNote.trim(),
      reviewed_by: adminUserId,
      reviewed_at: ts,
      updated_at: ts,
    };
    db.hostelLeaves[idx] = updated;

    // If approved retroactively, waive any missed-meal fines that overlap this leave's schedule window
    if (status === 'approved') {
      const settings = db.messSettings ?? DEFAULT_MESS_OPERATIONAL_SETTINGS;
      const waivedTxIds = new Set<string>();
      db.missedMealFines = db.missedMealFines.filter((f) => {
        if (f.user_id !== updated.user_id) return true;
        const exempt = isMealExemptByLeave(f.meal_date, f.meal_type, [updated], settings);
        if (exempt && f.transaction_id) waivedTxIds.add(f.transaction_id);
        return !exempt;
      });
      if (waivedTxIds.size > 0) {
        db.transactions = db.transactions.filter((t) => !waivedTxIds.has(t.id));
      }
    }

    writeLocalDb(db);
    return updated;
  }

  async evaluateMissedMealFines(userId: string, now: Date = new Date()): Promise<MissedMealFine[]> {
    const db = readLocalDb();
    const profile = db.profiles.find((p) => p.id === userId);
    if (!profile || profile.role === 'admin') return [];

    const settings = db.messSettings ?? DEFAULT_MESS_OPERATIONAL_SETTINGS;
    const candidates = computePendingMissedMealFines({
      accountCreatedAt: profile.created_at,
      messPurchases: db.messPurchases.filter((m) => m.user_id === userId),
      cancellations: db.mealCancellations.filter((c) => c.user_id === userId),
      leaves: db.hostelLeaves.filter((l) => l.user_id === userId),
      existingFines: db.missedMealFines.filter((f) => f.user_id === userId),
      settings,
      now,
    });

    if (candidates.length === 0) return [];
    const created: MissedMealFine[] = [];
    const ts = nowIso();

    for (const c of candidates) {
      // Double-check duplicate prevention
      if (
        db.missedMealFines.some(
          (f) => f.user_id === userId && f.meal_date === c.meal_date && f.meal_type === c.meal_type
        )
      ) {
        continue;
      }
      const txId = uuid();
      const fineId = uuid();
      const mealLabel = MESS_MEAL_TYPES.find((m) => m.id === c.meal_type)?.label ?? c.meal_type;

      db.transactions.push({
        id: txId,
        user_id: userId,
        type: 'expense',
        category_id: null,
        category_name: 'Missed-Meal Fine',
        category_group: 'HOSTEL',
        description: `Missed ${mealLabel} Fine (${c.meal_date})`,
        amount_paise: c.amount_paise,
        occurred_at: `${c.meal_date}T23:59:00.000Z`,
        payment_method: 'Wallet',
        notes: c.reason,
        receipt_url: '',
        source_module: 'fine',
        source_record_id: fineId,
        created_at: ts,
        updated_at: ts,
      });

      const fine: MissedMealFine = {
        id: fineId,
        user_id: userId,
        meal_date: c.meal_date,
        meal_type: c.meal_type,
        amount_paise: c.amount_paise,
        reason: c.reason,
        transaction_id: txId,
        created_at: ts,
      };
      db.missedMealFines.push(fine);
      created.push(fine);
    }

    if (created.length > 0) writeLocalDb(db);
    return created;
  }
}

// ============================================================================
// Live Supabase PostgreSQL + Auth Backend
// ============================================================================

export class SupabaseBackend implements CampusCashBackend {
  readonly mode = 'supabase' as const;

  private client() {
    if (!supabase) throw new Error('Supabase client not configured');
    return supabase;
  }

  async getCurrentUser(): Promise<StudentProfile | null> {
    const sb = this.client();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) return null;
    const { data, error } = await sb.from('profiles').select('*').eq('id', userData.user.id).single();
    if (error) return null;
    return data as StudentProfile;
  }

  async register(input: RegisterInput): Promise<{ profile: StudentProfile; verificationPending?: boolean }> {
    const sb = this.client();
    const emailNorm = input.email.trim().toLowerCase();
    const pocketPaise = Math.max(0, Math.trunc(input.monthly_pocket_money_paise));
    const { data, error } = await sb.auth.signUp({
      email: emailNorm,
      password: input.password,
      options: {
        data: {
          full_name: input.full_name.trim(),
          student_id_roll: input.student_id_roll.trim().toUpperCase(),
          department: input.department,
          academic_year: input.academic_year,
          current_semester: input.current_semester,
          hostel_info: input.hostel_info.trim(),
          avatar_url: input.avatar_url ?? '',
          monthly_pocket_money_paise: pocketPaise,
        },
      },
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Registration did not return a user');

    const fallbackProfile: StudentProfile = {
      id: data.user.id,
      full_name: input.full_name.trim(),
      email: emailNorm,
      student_id_roll: input.student_id_roll.trim().toUpperCase(),
      department: input.department,
      academic_year: input.academic_year,
      current_semester: input.current_semester,
      hostel_info: input.hostel_info.trim(),
      avatar_url: input.avatar_url ?? '',
      monthly_pocket_money_paise: pocketPaise,
      theme_preference: 'dark',
      institutional_verified: Boolean(data.user.email_confirmed_at),
      notification_preferences: {
        low_balance: true,
        budget_limit: true,
        high_spending: true,
        recurring_due: true,
        savings_milestone: true,
        low_balance_threshold_paise: 50000,
      },
      privacy_settings: {
        hide_balances_on_home: false,
        mask_student_roll: true,
      },
      created_at: nowIso(),
      updated_at: nowIso(),
    };

    // If email confirmation is pending (session is null), the auth.users trigger
    // has already provisioned the profile server-side; don't run client RLS insert.
    if (!data.session) {
      return {
        profile: fallbackProfile,
        verificationPending: requireHitEmailVerification || true,
      };
    }

    const { data: existing } = await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
    if (existing) {
      return { profile: existing as StudentProfile };
    }

    const { data: inserted, error: profError } = await sb
      .from('profiles')
      .upsert({
        id: data.user.id,
        full_name: fallbackProfile.full_name,
        email: fallbackProfile.email,
        student_id_roll: fallbackProfile.student_id_roll,
        department: fallbackProfile.department,
        academic_year: fallbackProfile.academic_year,
        current_semester: fallbackProfile.current_semester,
        hostel_info: fallbackProfile.hostel_info,
        avatar_url: fallbackProfile.avatar_url,
        monthly_pocket_money_paise: fallbackProfile.monthly_pocket_money_paise,
        institutional_verified: fallbackProfile.institutional_verified,
      })
      .select('*')
      .single();
    if (profError) throw new Error(profError.message);
    return { profile: inserted as StudentProfile };
  }

  async login(email: string, password: string): Promise<StudentProfile> {
    const sb = this.client();
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(error.message);
    const { data: profile, error: profErr } = await sb
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    if (profErr) throw new Error(profErr.message);
    return profile as StudentProfile;
  }

  async logout(): Promise<void> {
    const { error } = await this.client().auth.signOut();
    if (error) throw new Error(error.message);
  }

  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await this.client().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) throw new Error(error.message);
  }

  async updateProfile(userId: string, patch: Partial<StudentProfile>): Promise<StudentProfile> {
    const { data, error } = await this.client()
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as StudentProfile;
  }

  async deleteAccount(userId: string): Promise<void> {
    const { error } = await this.client().from('profiles').delete().eq('id', userId);
    if (error) throw new Error(error.message);
    await this.logout();
  }

  async loadWorkspace(userId: string): Promise<UserWorkspaceData> {
    const sb = this.client();
    const [
      profRes,
      foodRes,
      txRes,
      incRes,
      messRes,
      snackRes,
      hostelRes,
      budgetRes,
      goalRes,
      groupsRes,
      membersRes,
      sharedRes,
      settleRes,
      recRes,
      notifRes,
      settingsRes,
      cancelRes,
      leavesRes,
      finesRes,
    ] = await Promise.all([
      sb.from('profiles').select('*').eq('id', userId).single(),
      sb.from('food_items').select('*').eq('user_id', userId).order('sort_order'),
      sb.from('transactions').select('*').eq('user_id', userId).order('occurred_at', { ascending: false }),
      sb.from('income_records').select('*').eq('user_id', userId).order('received_date', { ascending: false }),
      sb.from('mess_purchases').select('*').eq('user_id', userId).order('purchased_at', { ascending: false }),
      sb.from('snack_purchases').select('*').eq('user_id', userId).order('purchased_at', { ascending: false }),
      sb.from('hostel_expenses').select('*').eq('user_id', userId).order('purchased_at', { ascending: false }),
      sb.from('budgets').select('*').eq('user_id', userId),
      sb.from('savings_goals').select('*').eq('user_id', userId),
      sb.from('roommate_groups').select('*'),
      sb.from('group_members').select('*'),
      sb.from('shared_expenses').select('*, splits:expense_splits(*)').order('occurred_at', { ascending: false }),
      sb.from('settlements').select('*').order('settled_at', { ascending: false }),
      sb.from('recurring_expenses').select('*').eq('user_id', userId),
      sb.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      sb.from('mess_operational_settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('meal_cancellations').select('*').eq('user_id', userId),
      sb.from('hostel_leaves').select('*').order('created_at', { ascending: false }),
      sb.from('missed_meal_fines').select('*').eq('user_id', userId).order('meal_date', { ascending: false }),
    ]);

    if (profRes.error) throw new Error(profRes.error.message);
    const profile = profRes.data as StudentProfile;
    const allLeaves = (leavesRes.data ?? []) as HostelLeaveRequest[];
    return {
      profile,
      foodItems: (foodRes.data ?? []) as FoodItem[],
      transactions: (txRes.data ?? []) as Transaction[],
      incomeRecords: (incRes.data ?? []) as IncomeRecord[],
      messPurchases: (messRes.data ?? []) as MessPurchase[],
      snackPurchases: (snackRes.data ?? []) as SnackPurchase[],
      hostelExpenses: (hostelRes.data ?? []) as HostelExpense[],
      budgets: (budgetRes.data ?? []) as BudgetLimit[],
      savingsGoals: (goalRes.data ?? []) as SavingsGoal[],
      roommateGroups: (groupsRes.data ?? []) as RoommateGroup[],
      groupMembers: (membersRes.data ?? []) as GroupMember[],
      sharedExpenses: (sharedRes.data ?? []) as SharedExpense[],
      settlements: (settleRes.data ?? []) as Settlement[],
      recurringExpenses: (recRes.data ?? []) as RecurringExpense[],
      notifications: (notifRes.data ?? []) as AppNotification[],
      messSettings: (settingsRes.data as MessOperationalSettings | null) ?? { ...DEFAULT_MESS_OPERATIONAL_SETTINGS },
      mealCancellations: (cancelRes.data ?? []) as MealCancellation[],
      hostelLeaves: allLeaves.filter((l) => l.user_id === userId),
      missedMealFines: (finesRes.data ?? []) as MissedMealFine[],
      adminLeaves: profile.role === 'admin' ? allLeaves : [],
    };
  }

  async addTransaction(userId: string, input: AddTransactionInput): Promise<Transaction> {
    const { data, error } = await this.client()
      .from('transactions')
      .insert({ ...input, user_id: userId, source_module: 'general' })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as Transaction;
  }

  async updateTransaction(userId: string, id: string, patch: Partial<AddTransactionInput>): Promise<Transaction> {
    const { data, error } = await this.client()
      .from('transactions')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as Transaction;
  }

  async deleteTransaction(userId: string, id: string): Promise<void> {
    const { error } = await this.client().from('transactions').delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async updateFoodItemPrice(userId: string, foodItemId: string, newPricePaise: number): Promise<FoodItem> {
    const { data, error } = await this.client()
      .from('food_items')
      .update({ current_price_paise: Math.trunc(newPricePaise) })
      .eq('id', foodItemId)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as FoodItem;
  }

  async addMessPurchase(_userId: string, input: AddMessPurchaseInput): Promise<MessPurchase> {
    const { data, error } = await this.client().rpc('record_mess_purchase', {
      p_food_item_id: input.food_item_id,
      p_unit_price_paise: input.unit_price_paise,
      p_quantity: input.quantity,
      p_meal_time: input.meal_time,
      p_purchased_at: input.purchased_at,
      p_notes: input.notes ?? null,
      p_payment_method: input.payment_method ?? 'UPI',
    });
    if (error) throw new Error(error.message);
    return data as MessPurchase;
  }

  async updateMessPurchase(
    userId: string,
    id: string,
    patch: { unit_price_paise_snapshot: number; quantity: number; meal_time: MealTime; purchased_at: string; notes: string }
  ): Promise<MessPurchase> {
    const { data, error } = await this.client()
      .from('mess_purchases')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    const updated = data as MessPurchase;
    if (updated.transaction_id) {
      await this.client()
        .from('transactions')
        .update({ amount_paise: updated.total_paise, occurred_at: updated.purchased_at, notes: updated.notes })
        .eq('id', updated.transaction_id);
    }
    return updated;
  }

  async deleteMessPurchase(userId: string, id: string): Promise<void> {
    const { data } = await this.client().from('mess_purchases').select('transaction_id').eq('id', id).single();
    const { error } = await this.client().from('mess_purchases').delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(error.message);
    if (data?.transaction_id) {
      await this.client().from('transactions').delete().eq('id', data.transaction_id);
    }
  }

  async addSnackPurchase(_userId: string, input: AddSnackPurchaseInput): Promise<SnackPurchase> {
    const { data, error } = await this.client().rpc('record_snack_purchase', {
      p_food_name: input.food_name,
      p_unit_price_paise: input.unit_price_paise,
      p_quantity: input.quantity,
      p_purchased_at: input.purchased_at,
      p_notes: input.notes ?? null,
      p_payment_method: input.payment_method ?? 'UPI',
    });
    if (error) throw new Error(error.message);
    return data as SnackPurchase;
  }

  async updateSnackPurchase(
    userId: string,
    id: string,
    patch: { food_name: string; unit_price_paise_snapshot: number; quantity: number; purchased_at: string; notes: string }
  ): Promise<SnackPurchase> {
    const { data, error } = await this.client()
      .from('snack_purchases')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    const updated = data as SnackPurchase;
    if (updated.transaction_id) {
      await this.client()
        .from('transactions')
        .update({
          description: updated.quantity > 1 ? `${updated.food_name} × ${updated.quantity}` : updated.food_name,
          amount_paise: updated.total_paise,
          occurred_at: updated.purchased_at,
          notes: updated.notes,
        })
        .eq('id', updated.transaction_id);
    }
    return updated;
  }

  async deleteSnackPurchase(userId: string, id: string): Promise<void> {
    const { data } = await this.client().from('snack_purchases').select('transaction_id').eq('id', id).single();
    const { error } = await this.client().from('snack_purchases').delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(error.message);
    if (data?.transaction_id) {
      await this.client().from('transactions').delete().eq('id', data.transaction_id);
    }
  }

  async addHostelExpense(_userId: string, input: AddHostelExpenseInput): Promise<HostelExpense> {
    const { data, error } = await this.client().rpc('record_hostel_expense', {
      p_item_type: input.item_type,
      p_custom_name: input.custom_name,
      p_amount_paise: input.amount_paise,
      p_purchased_at: input.purchased_at,
      p_notes: input.notes ?? null,
      p_payment_method: input.payment_method ?? 'UPI',
    });
    if (error) throw new Error(error.message);
    return data as HostelExpense;
  }

  async deleteHostelExpense(userId: string, id: string): Promise<void> {
    const { data } = await this.client().from('hostel_expenses').select('transaction_id').eq('id', id).single();
    const { error } = await this.client().from('hostel_expenses').delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(error.message);
    if (data?.transaction_id) {
      await this.client().from('transactions').delete().eq('id', data.transaction_id);
    }
  }

  async addIncomeRecord(_userId: string, input: AddIncomeInput): Promise<IncomeRecord> {
    const { data, error } = await this.client().rpc('record_income', {
      p_source: input.source,
      p_title: input.title,
      p_amount_paise: input.amount_paise,
      p_received_date: input.received_date,
      p_account_name: input.account_name,
      p_is_internal_transfer: input.is_internal_transfer,
      p_notes: input.notes ?? null,
      p_payment_method: input.payment_method ?? 'Bank Transfer',
    });
    if (error) throw new Error(error.message);
    return data as IncomeRecord;
  }

  async deleteIncomeRecord(userId: string, id: string): Promise<void> {
    const { data } = await this.client().from('income_records').select('transaction_id').eq('id', id).single();
    const { error } = await this.client().from('income_records').delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(error.message);
    if (data?.transaction_id) {
      await this.client().from('transactions').delete().eq('id', data.transaction_id);
    }
  }

  async upsertBudgetLimit(
    userId: string,
    monthKey: string,
    categorySlug: string,
    categoryLabel: string,
    limitPaise: number
  ): Promise<BudgetLimit> {
    const { data, error } = await this.client()
      .from('budgets')
      .upsert(
        {
          user_id: userId,
          month_key: monthKey,
          category_slug: categorySlug,
          category_label: categoryLabel,
          limit_paise: Math.max(0, Math.trunc(limitPaise)),
        },
        { onConflict: 'user_id,month_key,category_slug' }
      )
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as BudgetLimit;
  }

  async addSavingsGoal(
    userId: string,
    input: { name: string; target_amount_paise: number; current_amount_paise: number; target_date: string; category_icon: string }
  ): Promise<SavingsGoal> {
    const { data, error } = await this.client()
      .from('savings_goals')
      .insert({ ...input, user_id: userId })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as SavingsGoal;
  }

  async updateSavingsGoal(userId: string, id: string, patch: Partial<SavingsGoal>): Promise<SavingsGoal> {
    const { data, error } = await this.client()
      .from('savings_goals')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as SavingsGoal;
  }

  async deleteSavingsGoal(userId: string, id: string): Promise<void> {
    const { error } = await this.client().from('savings_goals').delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async createRoommateGroup(userId: string, name: string, hostelRoom: string, creatorName: string): Promise<RoommateGroup> {
    const sb = this.client();
    const { data: group, error } = await sb
      .from('roommate_groups')
      .insert({ created_by: userId, name: name.trim(), hostel_room: hostelRoom.trim() })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    await sb.from('group_members').insert({
      group_id: group.id,
      user_id: userId,
      display_name: creatorName.trim() || 'You',
      role: 'admin',
      status: 'active',
    });
    return group as RoommateGroup;
  }

  async joinRoommateGroup(_userId: string, inviteCode: string, displayName: string): Promise<string> {
    const { data, error } = await this.client().rpc('join_roommate_group_by_invite', {
      p_invite_code: inviteCode,
      p_display_name: displayName,
    });
    if (error) throw new Error(error.message);
    return data as string;
  }

  async addGroupMember(
    _userId: string,
    groupId: string,
    member: { display_name: string; email: string; roll_number: string }
  ): Promise<GroupMember> {
    const { data, error } = await this.client()
      .from('group_members')
      .insert({
        group_id: groupId,
        display_name: member.display_name.trim(),
        email: member.email.trim().toLowerCase(),
        roll_number: member.roll_number.trim().toUpperCase(),
        role: 'member',
        status: member.email ? 'invited' : 'active',
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as GroupMember;
  }

  async addSharedExpense(_userId: string, input: AddSharedExpenseInput): Promise<SharedExpense> {
    const { data, error } = await this.client().rpc('record_shared_expense', {
      p_group_id: input.group_id,
      p_paid_by_member_id: input.paid_by_member_id,
      p_title: input.title,
      p_total_amount_paise: input.total_amount_paise,
      p_split_mode: input.split_mode,
      p_occurred_at: input.occurred_at,
      p_notes: input.notes ?? null,
      p_splits: input.splits,
    });
    if (error) throw new Error(error.message);
    return data as SharedExpense;
  }

  async addSettlement(_userId: string, input: AddSettlementInput): Promise<Settlement> {
    const { data, error } = await this.client().rpc('record_settlement', {
      p_group_id: input.group_id,
      p_from_member_id: input.from_member_id,
      p_to_member_id: input.to_member_id,
      p_amount_paise: input.amount_paise,
      p_settled_at: input.settled_at,
      p_notes: input.notes ?? null,
      p_record_personal_tx: input.record_personal_tx ?? true,
    });
    if (error) throw new Error(error.message);
    return data as Settlement;
  }

  async addRecurringExpense(
    userId: string,
    input: { title: string; category_name: string; amount_paise: number; cadence: 'weekly' | 'monthly'; next_due_date: string }
  ): Promise<RecurringExpense> {
    const { data, error } = await this.client()
      .from('recurring_expenses')
      .insert({ ...input, user_id: userId })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as RecurringExpense;
  }

  async deleteRecurringExpense(userId: string, id: string): Promise<void> {
    const { error } = await this.client().from('recurring_expenses').delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async markNotificationRead(userId: string, id: string): Promise<void> {
    await this.client().from('notifications').update({ is_read: true }).eq('id', id).eq('user_id', userId);
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await this.client().from('notifications').update({ is_read: true }).eq('user_id', userId);
  }

  async pushNotification(
    userId: string,
    input: { type: AppNotification['type']; title: string; message: string }
  ): Promise<AppNotification> {
    const { data, error } = await this.client()
      .from('notifications')
      .insert({ ...input, user_id: userId })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as AppNotification;
  }

  async addCustomMessPurchase(
    _userId: string,
    input: {
      meal_time: MealTime;
      purchased_at: string;
      custom_items: CustomMealLineItem[];
      notes?: string;
      payment_method?: PaymentMethod;
    }
  ): Promise<MessPurchase> {
    const { data, error } = await this.client().rpc('record_custom_mess_purchase', {
      p_meal_time: input.meal_time,
      p_purchased_at: input.purchased_at,
      p_custom_items: input.custom_items,
      p_notes: input.notes ?? null,
      p_payment_method: input.payment_method ?? 'UPI',
    });
    if (error) throw new Error(error.message);
    return data as MessPurchase;
  }

  async updateCustomMessPurchase(
    userId: string,
    id: string,
    patch: {
      meal_time: MealTime;
      purchased_at: string;
      custom_items: CustomMealLineItem[];
      notes: string;
    }
  ): Promise<MessPurchase> {
    const total = sumPaise(patch.custom_items.map((i) => multiplyPaise(i.price_paise, i.quantity)));
    const summary = patch.custom_items
      .map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name))
      .join(', ');
    const { data, error } = await this.client()
      .from('mess_purchases')
      .update({
        meal_time: patch.meal_time,
        purchased_at: patch.purchased_at,
        custom_items: patch.custom_items,
        item_name_snapshot: summary,
        unit_price_paise_snapshot: total,
        quantity: 1,
        notes: patch.notes,
      })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    const updated = data as MessPurchase;
    if (updated.transaction_id) {
      await this.client()
        .from('transactions')
        .update({ amount_paise: updated.total_paise, occurred_at: updated.purchased_at, description: summary, notes: updated.notes })
        .eq('id', updated.transaction_id);
    }
    return updated;
  }

  async updateMessOperationalSettings(
    userId: string,
    patch: Partial<MessOperationalSettings>
  ): Promise<MessOperationalSettings> {
    const { data, error } = await this.client()
      .from('mess_operational_settings')
      .update({ ...patch, updated_by: userId })
      .eq('id', 1)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as MessOperationalSettings;
  }

  async saveMealCancellationsForDate(
    userId: string,
    mealDate: string,
    cancelledMeals: MessMealType[]
  ): Promise<MealCancellation[]> {
    const activeSet = new Set(cancelledMeals);
    const rows = MESS_MEAL_TYPES.map((m) => ({
      user_id: userId,
      meal_date: mealDate,
      meal_type: m.id,
      status: activeSet.has(m.id) ? 'active' : 'reverted',
    }));
    const { data, error } = await this.client()
      .from('meal_cancellations')
      .upsert(rows, { onConflict: 'user_id,meal_date,meal_type' })
      .select('*');
    if (error) throw new Error(error.message);
    return (data ?? []) as MealCancellation[];
  }

  async submitHostelLeave(
    userId: string,
    input: {
      departure_date: string;
      departure_time: string;
      return_date: string;
      return_time: string;
      reason: string;
    }
  ): Promise<HostelLeaveRequest> {
    const sb = this.client();
    const { data: prof } = await sb.from('profiles').select('full_name, student_id_roll').eq('id', userId).single();
    const { data, error } = await sb
      .from('hostel_leaves')
      .insert({
        user_id: userId,
        student_name: prof?.full_name ?? 'HIT Student',
        student_roll: prof?.student_id_roll ?? 'HIT',
        departure_date: input.departure_date,
        departure_time: input.departure_time,
        return_date: input.return_date,
        return_time: input.return_time,
        reason: input.reason.trim(),
        status: 'pending',
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as HostelLeaveRequest;
  }

  async updateHostelLeave(
    userId: string,
    id: string,
    patch: {
      departure_date: string;
      departure_time: string;
      return_date: string;
      return_time: string;
      reason: string;
    }
  ): Promise<HostelLeaveRequest> {
    const { data, error } = await this.client()
      .from('hostel_leaves')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .eq('status', 'pending')
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as HostelLeaveRequest;
  }

  async cancelHostelLeave(userId: string, id: string): Promise<HostelLeaveRequest> {
    const { data, error } = await this.client()
      .from('hostel_leaves')
      .update({ status: 'cancelled' })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as HostelLeaveRequest;
  }

  async reviewHostelLeave(
    adminUserId: string,
    id: string,
    status: 'approved' | 'rejected',
    adminNote = ''
  ): Promise<HostelLeaveRequest> {
    const { data, error } = await this.client()
      .from('hostel_leaves')
      .update({
        status,
        admin_note: adminNote.trim(),
        reviewed_by: adminUserId,
        reviewed_at: nowIso(),
      })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as HostelLeaveRequest;
  }

  async evaluateMissedMealFines(userId: string, now: Date = new Date()): Promise<MissedMealFine[]> {
    const ws = await this.loadWorkspace(userId);
    if (ws.profile.role === 'admin') return [];
    const candidates = computePendingMissedMealFines({
      accountCreatedAt: ws.profile.created_at,
      messPurchases: ws.messPurchases,
      cancellations: ws.mealCancellations,
      leaves: ws.hostelLeaves,
      existingFines: ws.missedMealFines,
      settings: ws.messSettings,
      now,
    });
    const created: MissedMealFine[] = [];
    for (const c of candidates) {
      const { data, error } = await this.client().rpc('record_missed_meal_fine', {
        p_meal_date: c.meal_date,
        p_meal_type: c.meal_type,
        p_amount_paise: c.amount_paise,
        p_reason: c.reason,
      });
      if (!error && data) created.push(data as MissedMealFine);
    }
    return created;
  }
}

export const backend: CampusCashBackend = isSupabaseConfigured
  ? new SupabaseBackend()
  : new LocalSandboxBackend();
