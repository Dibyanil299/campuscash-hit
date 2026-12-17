import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Building2, Sparkles } from 'lucide-react';
import { getDateKey, isSameMonth } from '../../lib/analytics';
import { formatINR, sumPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';

const COLORS = ['#78E6A3', '#49B87A', '#5FA8D3', '#E9B949', '#D97757', '#A78BFA', '#929D96'];

export function AnalyticsView({ onOpenHostelAnalytics }: { onOpenHostelAnalytics: () => void }) {
  const { workspace, dashboardSummary, hostelAnalytics, smartInsights, selectedMonth } = useApp();
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('monthly');

  const data = useMemo(() => {
    if (!workspace) return null;
    const monthExpenses = workspace.transactions.filter(
      (t) => t.type === 'expense' && isSameMonth(t.occurred_at, selectedMonth)
    );
    const monthIncome = workspace.transactions.filter(
      (t) => t.type === 'income' && isSameMonth(t.occurred_at, selectedMonth)
    );

    // Daily trend for selected month
    const dailyMap = new Map<string, { day: string; expenses: number; income: number }>();
    for (const tx of monthExpenses) {
      const k = getDateKey(tx.occurred_at);
      const entry = dailyMap.get(k) ?? { day: k.slice(8), expenses: 0, income: 0 };
      entry.expenses += Math.round(tx.amount_paise / 100);
      dailyMap.set(k, entry);
    }
    for (const tx of monthIncome) {
      const k = getDateKey(tx.occurred_at);
      const entry = dailyMap.get(k) ?? { day: k.slice(8), expenses: 0, income: 0 };
      entry.income += Math.round(tx.amount_paise / 100);
      dailyMap.set(k, entry);
    }
    const dailySeries = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, v]) => v);

    // Weekly comparison (This 7d vs Previous 7d + Highest spending day)
    const now = new Date();
    const thisWeekStart = new Date(now);
    thisWeekStart.setHours(0, 0, 0, 0);
    thisWeekStart.setDate(thisWeekStart.getDate() - 6);
    const prevWeekStart = new Date(thisWeekStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);

    const thisWeekExpenses = workspace.transactions.filter(
      (t) => t.type === 'expense' && new Date(t.occurred_at) >= thisWeekStart && new Date(t.occurred_at) <= now
    );
    const prevWeekExpenses = workspace.transactions.filter(
      (t) =>
        t.type === 'expense' &&
        new Date(t.occurred_at) >= prevWeekStart &&
        new Date(t.occurred_at) < thisWeekStart
    );

    const thisWeekTotalPaise = sumPaise(thisWeekExpenses.map((t) => t.amount_paise));
    const prevWeekTotalPaise = sumPaise(prevWeekExpenses.map((t) => t.amount_paise));

    const dayTotals = new Map<string, number>();
    for (const tx of thisWeekExpenses) {
      const k = getDateKey(tx.occurred_at);
      dayTotals.set(k, (dayTotals.get(k) ?? 0) + tx.amount_paise);
    }
    const sortedDays = Array.from(dayTotals.entries()).sort((a, b) => b[1] - a[1]);
    const highestSpendingDay = sortedDays[0] ? { date: sortedDays[0][0], amountPaise: sortedDays[0][1] } : null;

    const weeklySeries = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(thisWeekStart);
      d.setDate(d.getDate() + i);
      const k = getDateKey(d);
      const amt = sumPaise(thisWeekExpenses.filter((t) => getDateKey(t.occurred_at) === k).map((t) => t.amount_paise));
      return {
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        rupees: Math.round(amt / 100),
      };
    });

    // Category breakdown
    const catMap = new Map<string, number>();
    for (const tx of monthExpenses) {
      catMap.set(tx.category_name, (catMap.get(tx.category_name) ?? 0) + tx.amount_paise);
    }
    const categorySeries = Array.from(catMap.entries())
      .map(([name, paise]) => ({ name, paise, rupees: Math.round(paise / 100) }))
      .sort((a, b) => b.paise - a.paise);

    // Today stats
    const todayKey = getDateKey(now);
    const todayExpensesPaise = sumPaise(
      workspace.transactions.filter((t) => t.type === 'expense' && getDateKey(t.occurred_at) === todayKey).map((t) => t.amount_paise)
    );
    const todayIncomePaise = sumPaise(
      workspace.transactions.filter((t) => t.type === 'income' && getDateKey(t.occurred_at) === todayKey).map((t) => t.amount_paise)
    );

    return {
      dailySeries,
      weeklySeries,
      categorySeries,
      thisWeekTotalPaise,
      prevWeekTotalPaise,
      highestSpendingDay,
      todayExpensesPaise,
      todayIncomePaise,
      todaySavingsPaise: todayIncomePaise - todayExpensesPaise,
    };
  }, [workspace, selectedMonth]);

  if (!data || !dashboardSummary || !hostelAnalytics) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Financial Analytics</h2>
          <p className="text-xs text-muted">Daily, weekly & monthly expenditure intelligence for {selectedMonth}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-xl bg-surface border border-hairline">
            {(['daily', 'weekly', 'monthly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  granularity === g ? 'bg-card text-ink border border-hairline' : 'text-muted hover:text-ink'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onOpenHostelAnalytics}
            className="cc-btn-secondary text-xs flex items-center gap-1.5"
          >
            <Building2 className="h-3.5 w-3.5 text-accent" />
            <span>Hostel Analytics</span>
          </button>
        </div>
      </div>

      {/* Granularity KPIs */}
      {granularity === 'daily' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Today&apos;s Expenses</p>
            <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
              {formatINR(data.todayExpensesPaise)}
            </p>
          </div>
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Today&apos;s Income</p>
            <p className="text-xl font-display font-bold text-accent tabular-nums mt-1">
              {formatINR(data.todayIncomePaise)}
            </p>
          </div>
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Today&apos;s Net Savings</p>
            <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
              {formatINR(data.todaySavingsPaise)}
            </p>
          </div>
        </div>
      )}

      {granularity === 'weekly' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Weekly Spending (Last 7 Days)</p>
            <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
              {formatINR(data.thisWeekTotalPaise)}
            </p>
          </div>
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Previous 7 Days Comparison</p>
            <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
              {formatINR(data.prevWeekTotalPaise)}
            </p>
          </div>
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Highest Spending Day (7d)</p>
            <p className="text-base font-display font-bold text-accent tabular-nums mt-1">
              {data.highestSpendingDay
                ? `${data.highestSpendingDay.date} · ${formatINR(data.highestSpendingDay.amountPaise)}`
                : 'No expenses in last 7d'}
            </p>
          </div>
        </div>
      )}

      {granularity === 'monthly' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Total Expenditure</p>
            <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
              {formatINR(dashboardSummary.totalMonthlyExpensesPaise)}
            </p>
          </div>
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Total Income</p>
            <p className="text-xl font-display font-bold text-accent tabular-nums mt-1">
              {formatINR(dashboardSummary.totalMonthlyIncomePaise)}
            </p>
          </div>
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Remaining Balance</p>
            <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
              {formatINR(dashboardSummary.availableBalancePaise)}
            </p>
          </div>
          <div className="cc-card p-4">
            <p className="text-[11px] text-muted">Monthly Savings</p>
            <p className="text-xl font-display font-bold text-accent tabular-nums mt-1">
              {formatINR(dashboardSummary.monthlySavingsPaise)}
            </p>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="cc-card p-5 lg:col-span-7 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {granularity === 'weekly' ? '7-Day Spending Bar Graph (₹)' : 'Monthly Spending Trajectory (₹)'}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {granularity === 'weekly' ? (
                <BarChart data={data.weeklySeries}>
                  <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <Tooltip
                    formatter={(v: number) => [`₹${v}`, 'Spent']}
                    contentStyle={{
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: '12px',
                      color: 'var(--text-main)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="rupees" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={data.dailySeries}>
                  <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <Tooltip
                    formatter={(v: number, key: string) => [`₹${v}`, key === 'expenses' ? 'Expenses' : 'Income']}
                    contentStyle={{
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: '12px',
                      color: 'var(--text-main)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    stroke="var(--accent)"
                    fill="var(--accent)"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cc-card p-5 lg:col-span-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Category Breakdown</h3>
          {data.categorySeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-muted">
              No category expenses recorded for {selectedMonth}.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.categorySeries}
                      dataKey="rupees"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {data.categorySeries.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => [`₹${v}`, 'Spent']}
                      contentStyle={{
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-hairline)',
                        borderRadius: '12px',
                        color: 'var(--text-main)',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {data.categorySeries.map((c, idx) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-muted">
                      <span
                        className="h-2.5 w-2.5 rounded-full inline-block"
                        style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                      />
                      <span className="text-ink">{c.name}</span>
                    </span>
                    <span className="font-semibold text-ink tabular-nums">{formatINR(c.paise)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Smart Financial Intelligence */}
      <section className="cc-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <h3 className="font-display text-sm font-semibold text-ink">Smart Financial Intelligence</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {smartInsights.map((ins) => (
            <div key={ins.id} className="p-3.5 rounded-xl bg-surface border border-hairline space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">{ins.title}</p>
                {ins.isEstimate && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-card border border-hairline text-muted">
                    Estimate
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted">{ins.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
