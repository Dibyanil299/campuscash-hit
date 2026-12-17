import { getDateKey } from './analytics';
import { sumPaise } from './money';
import type {
  HostelLeaveRequest,
  MealCancellation,
  MessMealType,
  MessOperationalSettings,
  MessPurchase,
  MissedMealFine,
} from '../types/domain';

export const MESS_MEAL_TYPES: { id: MessMealType; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'evening_snacks', label: 'Evening Snacks' },
  { id: 'dinner', label: 'Dinner' },
];

export const MISSED_MEAL_FINE_PAISE: Record<MessMealType, number> = {
  breakfast: 2000, // ₹20
  lunch: 3500, // ₹35
  evening_snacks: 2000, // ₹20
  dinner: 3500, // ₹35
};

export const DEFAULT_MESS_OPERATIONAL_SETTINGS: MessOperationalSettings = {
  id: 1,
  breakfast_status: 'running',
  evening_snacks_status: 'running',
  breakfast_start_time: '07:30',
  breakfast_deadline_time: '10:00',
  lunch_start_time: '12:00',
  lunch_deadline_time: '14:30',
  evening_snacks_start_time: '16:30',
  evening_snacks_deadline_time: '18:30',
  dinner_start_time: '19:30',
  dinner_deadline_time: '22:00',
  cancellation_deadline_time: '22:00',
  updated_at: new Date().toISOString(),
};

export function parseLocalDateTime(dateStr: string, timeHHMM: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return getDateKey(dt);
}

export function getTomorrowDateKey(now: Date = new Date()): string {
  const t = new Date(now);
  t.setDate(t.getDate() + 1);
  return getDateKey(t);
}

export function getMealScheduleTimes(
  mealType: MessMealType,
  settings: MessOperationalSettings
): { start: string; deadline: string } {
  switch (mealType) {
    case 'breakfast':
      return { start: settings.breakfast_start_time, deadline: settings.breakfast_deadline_time };
    case 'lunch':
      return { start: settings.lunch_start_time, deadline: settings.lunch_deadline_time };
    case 'evening_snacks':
      return { start: settings.evening_snacks_start_time, deadline: settings.evening_snacks_deadline_time };
    case 'dinner':
      return { start: settings.dinner_start_time, deadline: settings.dinner_deadline_time };
  }
}

export function isMealServiceRunning(
  mealType: MessMealType,
  settings: MessOperationalSettings
): boolean {
  if (mealType === 'breakfast' && settings.breakfast_status === 'permanently_cancelled') {
    return false;
  }
  if (mealType === 'evening_snacks' && settings.evening_snacks_status === 'permanently_cancelled') {
    return false;
  }
  return true;
}

/**
 * Checks whether a specific meal on `mealDate` falls within an APPROVED leave's
 * actual departure-to-return schedule window (supports partial-day leaves).
 */
export function isMealExemptByLeave(
  mealDate: string,
  mealType: MessMealType,
  leaves: HostelLeaveRequest[],
  settings: MessOperationalSettings
): boolean {
  const { start, deadline } = getMealScheduleTimes(mealType, settings);
  const mealStart = parseLocalDateTime(mealDate, start).getTime();
  const mealEnd = parseLocalDateTime(mealDate, deadline).getTime();
  const mealMid = Math.floor((mealStart + mealEnd) / 2);

  for (const leave of leaves) {
    if (leave.status !== 'approved') continue;
    const dep = parseLocalDateTime(leave.departure_date, leave.departure_time).getTime();
    const ret = parseLocalDateTime(leave.return_date, leave.return_time).getTime();
    if (dep <= mealMid && ret >= mealMid) {
      return true;
    }
  }
  return false;
}

/**
 * Lists all meals exempted during a given leave period (used for UI preview & billing).
 */
export function listLeaveExemptMeals(
  leave: Pick<HostelLeaveRequest, 'departure_date' | 'departure_time' | 'return_date' | 'return_time'>,
  settings: MessOperationalSettings
): { date: string; meal: MessMealType }[] {
  const result: { date: string; meal: MessMealType }[] = [];
  if (!leave.departure_date || !leave.return_date || leave.return_date < leave.departure_date) {
    return result;
  }

  const fakeApproved: HostelLeaveRequest = {
    id: 'preview',
    user_id: 'preview',
    student_name: '',
    student_roll: '',
    departure_date: leave.departure_date,
    departure_time: leave.departure_time || '00:00',
    return_date: leave.return_date,
    return_time: leave.return_time || '23:59',
    reason: '',
    status: 'approved',
    admin_note: '',
    reviewed_by: null,
    reviewed_at: null,
    created_at: '',
    updated_at: '',
  };

  let cur = leave.departure_date;
  let guard = 0;
  while (cur <= leave.return_date && guard < 120) {
    for (const m of MESS_MEAL_TYPES) {
      if (isMealExemptByLeave(cur, m.id, [fakeApproved], settings)) {
        result.push({ date: cur, meal: m.id });
      }
    }
    cur = addDaysToDateKey(cur, 1);
    guard++;
  }
  return result;
}

/**
 * Cancellation deadline for a meal on `targetDate` is `cancellation_deadline_time`
 * on the day BEFORE `targetDate` (e.g., 22:00 tonight for tomorrow's meals).
 */
export function getCancellationDeadlineForDate(
  targetDate: string,
  settings: MessOperationalSettings
): Date {
  const prevDay = addDaysToDateKey(targetDate, -1);
  return parseLocalDateTime(prevDay, settings.cancellation_deadline_time);
}

export function canModifyCancellationForDate(
  targetDate: string,
  settings: MessOperationalSettings,
  now: Date = new Date()
): boolean {
  const deadline = getCancellationDeadlineForDate(targetDate, settings);
  return now.getTime() <= deadline.getTime();
}

export interface PendingFineCandidate {
  meal_date: string;
  meal_type: MessMealType;
  amount_paise: number;
  reason: string;
}

/**
 * Determines which missed-meal fines must be generated as of `now`,
 * respecting reporting deadlines, active cancellations, approved leaves,
 * discontinued service status, and duplicate prevention.
 */
export function computePendingMissedMealFines(params: {
  accountCreatedAt: string;
  messPurchases: MessPurchase[];
  cancellations: MealCancellation[];
  leaves: HostelLeaveRequest[];
  existingFines: MissedMealFine[];
  settings: MessOperationalSettings;
  now?: Date;
  lookbackDays?: number;
}): PendingFineCandidate[] {
  const now = params.now ?? new Date();
  const todayKey = getDateKey(now);
  const createdKey = getDateKey(params.accountCreatedAt);
  const lookbackKey = addDaysToDateKey(todayKey, -(params.lookbackDays ?? 14));
  const startKey = createdKey > lookbackKey ? createdKey : lookbackKey;

  const consumedSet = new Set<string>();
  for (const p of params.messPurchases) {
    if (p.meal_time === 'other') continue;
    const pDate = getDateKey(p.purchased_at);
    consumedSet.add(`${pDate}::${p.meal_time}`);
  }

  const cancelledSet = new Set<string>();
  for (const c of params.cancellations) {
    if (c.status === 'active') {
      cancelledSet.add(`${c.meal_date}::${c.meal_type}`);
    }
  }

  const existingFineSet = new Set<string>();
  for (const f of params.existingFines) {
    existingFineSet.add(`${f.meal_date}::${f.meal_type}`);
  }

  const candidates: PendingFineCandidate[] = [];
  let curDate = startKey;
  let guard = 0;

  while (curDate <= todayKey && guard < 45) {
    for (const meal of MESS_MEAL_TYPES) {
      if (!isMealServiceRunning(meal.id, params.settings)) continue;

      const { deadline } = getMealScheduleTimes(meal.id, params.settings);
      const deadlineDt = parseLocalDateTime(curDate, deadline);
      // Do NOT generate fines before the reporting deadline has passed
      if (now.getTime() <= deadlineDt.getTime()) continue;

      // Skip dates strictly before account creation timestamp if on creation day after deadline
      const createdDt = new Date(params.accountCreatedAt);
      if (curDate === createdKey && createdDt.getTime() > deadlineDt.getTime()) continue;

      const key = `${curDate}::${meal.id}`;
      if (existingFineSet.has(key)) continue;
      if (consumedSet.has(key)) continue;
      if (cancelledSet.has(key)) continue;
      if (isMealExemptByLeave(curDate, meal.id, params.leaves, params.settings)) continue;

      candidates.push({
        meal_date: curDate,
        meal_type: meal.id,
        amount_paise: MISSED_MEAL_FINE_PAISE[meal.id],
        reason: `No ${meal.label.toLowerCase()} recorded or cancelled before ${deadline}`,
      });
    }
    curDate = addDaysToDateKey(curDate, 1);
    guard++;
  }

  return candidates;
}

export interface MessBillingSummary {
  monthKey: string;
  breakfastPaise: number;
  lunchPaise: number;
  eveningSnacksPaise: number;
  dinnerPaise: number;
  otherMessPaise: number;
  totalMealsPaise: number;
  totalFinesPaise: number;
  totalMessBillPaise: number;
  finesCount: number;
  cancellationsCount: number;
  leaveExemptMealsCount: number;
}

export function computeMessBillingSummary(
  messPurchases: MessPurchase[],
  fines: MissedMealFine[],
  cancellations: MealCancellation[],
  leaves: HostelLeaveRequest[],
  settings: MessOperationalSettings,
  monthKey: string
): MessBillingSummary {
  const monthPurchases = messPurchases.filter((p) => getDateKey(p.purchased_at).slice(0, 7) === monthKey);
  const byMeal = (mt: MessPurchase['meal_time']) =>
    sumPaise(monthPurchases.filter((p) => p.meal_time === mt).map((p) => p.total_paise));

  const breakfastPaise = byMeal('breakfast');
  const lunchPaise = byMeal('lunch');
  const eveningSnacksPaise = byMeal('evening_snacks');
  const dinnerPaise = byMeal('dinner');
  const otherMessPaise = byMeal('other');
  const totalMealsPaise = breakfastPaise + lunchPaise + eveningSnacksPaise + dinnerPaise + otherMessPaise;

  const monthFines = fines.filter((f) => f.meal_date.slice(0, 7) === monthKey);
  const totalFinesPaise = sumPaise(monthFines.map((f) => f.amount_paise));

  const cancellationsCount = cancellations.filter(
    (c) => c.status === 'active' && c.meal_date.slice(0, 7) === monthKey
  ).length;

  let leaveExemptMealsCount = 0;
  for (const lv of leaves) {
    if (lv.status !== 'approved') continue;
    const exemptList = listLeaveExemptMeals(lv, settings);
    leaveExemptMealsCount += exemptList.filter((e) => e.date.slice(0, 7) === monthKey).length;
  }

  return {
    monthKey,
    breakfastPaise,
    lunchPaise,
    eveningSnacksPaise,
    dinnerPaise,
    otherMessPaise,
    totalMealsPaise,
    totalFinesPaise,
    totalMessBillPaise: totalMealsPaise + totalFinesPaise,
    finesCount: monthFines.length,
    cancellationsCount,
    leaveExemptMealsCount,
  };
}
