import { calcPercentage, formatINR, sumPaise } from './money';
import type {
  BudgetLimit,
  HostelExpense,
  IncomeRecord,
  MessPurchase,
  SmartInsight,
  SnackPurchase,
  StudentProfile,
  Transaction,
} from '../types/domain';

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isSameMonth(isoDate: string, monthKey: string): boolean {
  return getMonthKey(new Date(isoDate)) === monthKey;
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export interface DashboardSummary {
  monthKey: string;
  monthlyPocketMoneyPaise: number;
  totalMonthlyIncomePaise: number; // excludes internal transfers
  totalMonthlyExpensesPaise: number;
  availableBalancePaise: number;
  remainingMonthlyBudgetPaise: number;
  allocatedBudgetPaise: number;
  budgetUtilizedPct: number;
  todaySpendingPaise: number;
  weeklyExpenditurePaise: number;
  monthlySavingsPaise: number;
  daysElapsed: number;
  daysRemaining: number;
  averageDailySpendPaise: number;
  projectedMonthEndBalancePaise: number;
}

export function computeDashboardSummary(
  profile: StudentProfile | null,
  transactions: Transaction[],
  incomeRecords: IncomeRecord[],
  budgets: BudgetLimit[],
  monthKey: string,
  now: Date = new Date()
): DashboardSummary {
  const pocketMoney = profile?.monthly_pocket_money_paise ?? 0;

  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && isSameMonth(t.occurred_at, monthKey)
  );
  const totalMonthlyExpensesPaise = sumPaise(monthExpenses.map((t) => t.amount_paise));

  // Strictly exclude internal transfers from income totals
  const monthNonTransferIncome = incomeRecords.filter(
    (inc) => !inc.is_internal_transfer && inc.received_date.slice(0, 7) === monthKey
  );
  const recordedIncomePaise = sumPaise(monthNonTransferIncome.map((i) => i.amount_paise));
  const totalMonthlyIncomePaise = pocketMoney + recordedIncomePaise;

  const totalBudgetRow = budgets.find((b) => b.month_key === monthKey && b.category_slug === 'total');
  const allocatedBudgetPaise = totalBudgetRow && totalBudgetRow.limit_paise > 0
    ? totalBudgetRow.limit_paise
    : totalMonthlyIncomePaise;

  const availableBalancePaise = totalMonthlyIncomePaise - totalMonthlyExpensesPaise;
  const remainingMonthlyBudgetPaise = allocatedBudgetPaise - totalMonthlyExpensesPaise;
  const budgetUtilizedPct = calcPercentage(totalMonthlyExpensesPaise, allocatedBudgetPaise);

  const todayKey = getDateKey(now);
  const todaySpendingPaise = sumPaise(
    monthExpenses.filter((t) => getDateKey(t.occurred_at) === todayKey).map((t) => t.amount_paise)
  );

  // Rolling 7 days (including today)
  const weekCutoff = new Date(now);
  weekCutoff.setHours(0, 0, 0, 0);
  weekCutoff.setDate(weekCutoff.getDate() - 6);
  const weeklyExpenditurePaise = sumPaise(
    transactions
      .filter((t) => t.type === 'expense' && new Date(t.occurred_at) >= weekCutoff && new Date(t.occurred_at) <= now)
      .map((t) => t.amount_paise)
  );

  const monthlySavingsPaise = totalMonthlyIncomePaise - totalMonthlyExpensesPaise;

  const totalDays = getDaysInMonth(monthKey);
  const currentMonthKey = getMonthKey(now);
  const daysElapsed = monthKey === currentMonthKey ? Math.max(1, now.getDate()) : totalDays;
  const daysRemaining = monthKey === currentMonthKey ? Math.max(0, totalDays - now.getDate()) : 0;

  const averageDailySpendPaise = daysElapsed > 0 ? Math.round(totalMonthlyExpensesPaise / daysElapsed) : 0;
  const projectedRemainingSpend = averageDailySpendPaise * daysRemaining;
  const projectedMonthEndBalancePaise = availableBalancePaise - projectedRemainingSpend;

  return {
    monthKey,
    monthlyPocketMoneyPaise: pocketMoney,
    totalMonthlyIncomePaise,
    totalMonthlyExpensesPaise,
    availableBalancePaise,
    remainingMonthlyBudgetPaise,
    allocatedBudgetPaise,
    budgetUtilizedPct,
    todaySpendingPaise,
    weeklyExpenditurePaise,
    monthlySavingsPaise,
    daysElapsed,
    daysRemaining,
    averageDailySpendPaise,
    projectedMonthEndBalancePaise,
  };
}

export interface HostelAnalyticsData {
  vegThaliPaise: number;
  vegThaliCount: number;
  eggThaliPaise: number;
  eggThaliCount: number;
  normalFishPaise: number;
  normalFishCount: number;
  specialFishPaise: number;
  specialFishCount: number;
  chicken70Paise: number;
  chicken70Count: number;
  chicken90Paise: number;
  chicken90Count: number;
  biryaniPaise: number;
  biryaniCount: number;
  friedRicePaise: number;
  friedRiceCount: number;
  totalMessPaise: number;
  totalSnackPaise: number;
  combinedFoodPaise: number;
  totalLaundryPaise: number;
  totalEssentialsPaise: number;
  totalFishPaise: number;
  totalChickenPaise: number;
  mostFrequentMeal: { name: string; count: number } | null;
  mostExpensiveMealCategory: { name: string; amountPaise: number } | null;
  avgDailyMessPaise: number;
  avgDailySnackPaise: number;
  mealBreakdownSeries: { name: string; amountRupees: number; amountPaise: number; count: number }[];
}

export function computeHostelAnalytics(
  messPurchases: MessPurchase[],
  snackPurchases: SnackPurchase[],
  hostelExpenses: HostelExpense[],
  monthKey: string,
  now: Date = new Date()
): HostelAnalyticsData {
  const monthMess = messPurchases.filter((m) => isSameMonth(m.purchased_at, monthKey));
  const monthSnacks = snackPurchases.filter((s) => isSameMonth(s.purchased_at, monthKey));
  const monthHostel = hostelExpenses.filter((h) => isSameMonth(h.purchased_at, monthKey));

  const bucket = (slug: string) => {
    const items = monthMess.filter((m) => m.item_slug === slug);
    return {
      paise: sumPaise(items.map((i) => i.total_paise)),
      count: items.reduce((acc, i) => acc + i.quantity, 0),
    };
  };

  const veg = bucket('veg_thali');
  const egg = bucket('egg_thali');
  const normalFish = bucket('normal_fish_thali');
  const specialFish = bucket('special_fish_thali');
  const chicken70 = bucket('chicken_thali_70');
  const chicken90 = bucket('chicken_thali_90');
  const biryani = bucket('biryani');
  const friedRice = bucket('fried_rice');

  const totalMessPaise = sumPaise(monthMess.map((m) => m.total_paise));
  const totalSnackPaise = sumPaise(monthSnacks.map((s) => s.total_paise));
  const combinedFoodPaise = totalMessPaise + totalSnackPaise;

  const laundryItems = monthHostel.filter((h) => h.item_type === 'Laundry' || h.item_type === 'Ironing');
  const essentialItems = monthHostel.filter((h) => h.item_type !== 'Laundry' && h.item_type !== 'Ironing');
  const totalLaundryPaise = sumPaise(laundryItems.map((h) => h.amount_paise));
  const totalEssentialsPaise = sumPaise(essentialItems.map((h) => h.amount_paise));

  const totalFishPaise = normalFish.paise + specialFish.paise;
  const totalChickenPaise = chicken70.paise + chicken90.paise;

  const mealSeries = [
    { name: 'Veg Thali', amountPaise: veg.paise, count: veg.count },
    { name: 'Egg Thali', amountPaise: egg.paise, count: egg.count },
    { name: 'Normal Fish Thali', amountPaise: normalFish.paise, count: normalFish.count },
    { name: 'Special Fish Thali', amountPaise: specialFish.paise, count: specialFish.count },
    { name: 'Chicken Thali ₹70', amountPaise: chicken70.paise, count: chicken70.count },
    { name: 'Chicken Thali ₹90', amountPaise: chicken90.paise, count: chicken90.count },
    { name: 'Biryani', amountPaise: biryani.paise, count: biryani.count },
    { name: 'Fried Rice', amountPaise: friedRice.paise, count: friedRice.count },
  ];

  const nonZeroCount = mealSeries.filter((m) => m.count > 0).sort((a, b) => b.count - a.count);
  const mostFrequentMeal = nonZeroCount.length > 0 ? { name: nonZeroCount[0].name, count: nonZeroCount[0].count } : null;

  const nonZeroAmt = mealSeries.filter((m) => m.amountPaise > 0).sort((a, b) => b.amountPaise - a.amountPaise);
  const mostExpensiveMealCategory =
    nonZeroAmt.length > 0 ? { name: nonZeroAmt[0].name, amountPaise: nonZeroAmt[0].amountPaise } : null;

  const daysElapsed =
    monthKey === getMonthKey(now) ? Math.max(1, now.getDate()) : getDaysInMonth(monthKey);

  return {
    vegThaliPaise: veg.paise,
    vegThaliCount: veg.count,
    eggThaliPaise: egg.paise,
    eggThaliCount: egg.count,
    normalFishPaise: normalFish.paise,
    normalFishCount: normalFish.count,
    specialFishPaise: specialFish.paise,
    specialFishCount: specialFish.count,
    chicken70Paise: chicken70.paise,
    chicken70Count: chicken70.count,
    chicken90Paise: chicken90.paise,
    chicken90Count: chicken90.count,
    biryaniPaise: biryani.paise,
    biryaniCount: biryani.count,
    friedRicePaise: friedRice.paise,
    friedRiceCount: friedRice.count,
    totalMessPaise,
    totalSnackPaise,
    combinedFoodPaise,
    totalLaundryPaise,
    totalEssentialsPaise,
    totalFishPaise,
    totalChickenPaise,
    mostFrequentMeal,
    mostExpensiveMealCategory,
    avgDailyMessPaise: Math.round(totalMessPaise / daysElapsed),
    avgDailySnackPaise: Math.round(totalSnackPaise / daysElapsed),
    mealBreakdownSeries: mealSeries.map((m) => ({
      ...m,
      amountRupees: Math.round(m.amountPaise / 100),
    })),
  };
}

/**
 * Rule-based Smart Financial Intelligence Engine.
 * Strictly computed from real persisted records — NEVER fabricates numbers.
 */
export function generateSmartInsights(
  summary: DashboardSummary,
  hostelAnalytics: HostelAnalyticsData,
  transactions: Transaction[],
  messPurchases: MessPurchase[],
  monthKey: string
): SmartInsight[] {
  const insights: SmartInsight[] = [];
  const monthExpenses = transactions.filter((t) => t.type === 'expense' && isSameMonth(t.occurred_at, monthKey));

  if (monthExpenses.length === 0) {
    return [
      {
        id: 'empty-ledger',
        tone: 'neutral',
        title: 'No expenses recorded this month yet',
        detail: 'Add your first hostel mess meal, evening snack, or expense to unlock live spending intelligence.',
      },
    ];
  }

  // 1. Evening snacks total
  if (hostelAnalytics.totalSnackPaise > 0) {
    insights.push({
      id: 'snacks-total',
      tone: hostelAnalytics.totalSnackPaise > 150000 ? 'warning' : 'neutral',
      title: `You spent ${formatINR(hostelAnalytics.totalSnackPaise)} on evening snacks this month.`,
      detail: `Daily average snack spend is ${formatINR(hostelAnalytics.avgDailySnackPaise)} across ${summary.daysElapsed} days.`,
    });
  }

  // 2. Specific Chicken / Fish meal counts (real records)
  const monthMess = messPurchases.filter((m) => isSameMonth(m.purchased_at, monthKey));
  const c90Count = monthMess
    .filter((m) => m.item_slug === 'chicken_thali_90')
    .reduce((acc, m) => acc + m.quantity, 0);
  if (c90Count > 0) {
    insights.push({
      id: 'chicken-90-freq',
      tone: 'neutral',
      title: `You purchased Chicken Thali ₹90 ${c90Count} ${c90Count === 1 ? 'time' : 'times'} this month.`,
      detail: `Total spent on Chicken Thali ₹90: ${formatINR(hostelAnalytics.chicken90Paise)}.`,
    });
  }

  // 3. Remaining budget & daily average
  insights.push({
    id: 'remaining-budget',
    tone: summary.remainingMonthlyBudgetPaise < 0 ? 'warning' : 'positive',
    title:
      summary.remainingMonthlyBudgetPaise >= 0
        ? `You have ${formatINR(summary.remainingMonthlyBudgetPaise)} remaining in your monthly budget.`
        : `You have exceeded your monthly budget by ${formatINR(Math.abs(summary.remainingMonthlyBudgetPaise))}.`,
    detail: `Your average daily expenditure is ${formatINR(summary.averageDailySpendPaise)}.`,
  });

  // 4. Weekend vs Weekday spending comparison
  let weekendTotal = 0;
  let weekdayTotal = 0;
  let weekendDays = 0;
  let weekdayDays = 0;
  const weekendDates = new Set<string>();
  const weekdayDates = new Set<string>();

  for (const tx of monthExpenses) {
    const d = new Date(tx.occurred_at);
    const day = d.getDay();
    const key = getDateKey(d);
    if (day === 0 || day === 6) {
      weekendTotal += tx.amount_paise;
      weekendDates.add(key);
    } else {
      weekdayTotal += tx.amount_paise;
      weekdayDates.add(key);
    }
  }
  weekendDays = weekendDates.size;
  weekdayDays = weekdayDates.size;

  if (weekendDays > 0 && weekdayDays > 0) {
    const weekendAvg = Math.round(weekendTotal / weekendDays);
    const weekdayAvg = Math.round(weekdayTotal / weekdayDays);
    if (weekendAvg > weekdayAvg) {
      insights.push({
        id: 'weekend-vs-weekday',
        tone: 'neutral',
        title: 'Your weekend spending is higher than your weekday spending.',
        detail: `Weekend daily average ${formatINR(weekendAvg)} vs weekday ${formatINR(weekdayAvg)}.`,
      });
    } else if (weekdayAvg > weekendAvg) {
      insights.push({
        id: 'weekend-vs-weekday',
        tone: 'positive',
        title: 'Your weekday spending is higher than your weekend spending.',
        detail: `Weekday daily average ${formatINR(weekdayAvg)} vs weekend ${formatINR(weekendAvg)}.`,
      });
    }
  }

  // 5. Week-over-week Outside Food comparison
  const now = new Date();
  const thisWeekStart = new Date(now);
  thisWeekStart.setHours(0, 0, 0, 0);
  thisWeekStart.setDate(thisWeekStart.getDate() - 6);
  const prevWeekStart = new Date(thisWeekStart);
  prevWeekStart.setDate(prevWeekStart.getDate() - 7);

  const outsideThisWeek = sumPaise(
    transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          t.category_name === 'Outside Food' &&
          new Date(t.occurred_at) >= thisWeekStart &&
          new Date(t.occurred_at) <= now
      )
      .map((t) => t.amount_paise)
  );
  const outsidePrevWeek = sumPaise(
    transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          t.category_name === 'Outside Food' &&
          new Date(t.occurred_at) >= prevWeekStart &&
          new Date(t.occurred_at) < thisWeekStart
      )
      .map((t) => t.amount_paise)
  );

  if (outsidePrevWeek > 0 && outsideThisWeek > outsidePrevWeek) {
    const pct = Math.round(((outsideThisWeek - outsidePrevWeek) * 100) / outsidePrevWeek);
    insights.push({
      id: 'outside-food-wow',
      tone: 'warning',
      title: `You have spent ${pct}% more on outside food this week.`,
      detail: `${formatINR(outsideThisWeek)} this week compared to ${formatINR(outsidePrevWeek)} last week.`,
    });
  }

  // 6. Budget runway projection (clearly marked as Estimate)
  if (summary.averageDailySpendPaise > 0 && summary.availableBalancePaise > 0) {
    const runwayDays = Math.floor(summary.availableBalancePaise / summary.averageDailySpendPaise);
    insights.push({
      id: 'runway-estimate',
      tone: runwayDays < summary.daysRemaining ? 'warning' : 'positive',
      isEstimate: true,
      title: `Estimate: At your current spending rate, your balance may last another ${runwayDays} ${runwayDays === 1 ? 'day' : 'days'}.`,
      detail: `Based on ${formatINR(summary.averageDailySpendPaise)}/day average spend over ${summary.daysElapsed} days.`,
    });
  }

  return insights;
}

export function exportTransactionsToCSV(transactions: Transaction[]): string {
  const escape = (val: string) => {
    const safe = val.replace(/"/g, '""');
    return /[",\n\r]/.test(safe) ? `"${safe}"` : safe;
  };

  const headers = [
    'Date',
    'Time',
    'Type',
    'Description',
    'Category Group',
    'Category',
    'Amount (INR)',
    'Amount (Paise)',
    'Payment Method',
    'Module',
    'Notes',
  ];

  const rows = transactions.map((tx) => {
    const d = new Date(tx.occurred_at);
    const dateStr = getDateKey(d);
    const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const rupees = (tx.amount_paise / 100).toFixed(2);
    return [
      dateStr,
      timeStr,
      tx.type,
      tx.description,
      tx.category_group,
      tx.category_name,
      rupees,
      String(tx.amount_paise),
      tx.payment_method,
      tx.source_module,
      tx.notes ?? '',
    ]
      .map(escape)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}
