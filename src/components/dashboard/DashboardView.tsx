import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CalendarX2,
  Coffee,
  Eye,
  EyeOff,
  PiggyBank,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { getTomorrowDateKey } from '../../lib/messRules';
import { formatINR } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import { AdminMessModule } from '../hostel/AdminMessModule';
import { getTomorrowPromptStorageKey, TomorrowCancellationModal } from '../hostel/TomorrowCancellationModal';
import type { NavTab, QuickActionKind } from '../layout/AppShell';
import { DashboardSkeleton, EmptyState } from '../ui/Primitives';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onQuickAction: (action: QuickActionKind) => void;
}

export function DashboardView({ onNavigate, onQuickAction }: DashboardViewProps) {
  const { user, workspace, dashboardSummary, messBillingSummary, smartInsights, refreshWorkspace } = useApp();
  const [tomorrowOpen, setTomorrowOpen] = useState(false);

  useEffect(() => {
    if (!user || user.role === 'admin') return;
    const tomorrowKey = getTomorrowDateKey();
    const seenFor = localStorage.getItem(getTomorrowPromptStorageKey(user.id));
    if (seenFor !== tomorrowKey) {
      setTomorrowOpen(true);
    }
  }, [user]);

  if (!workspace || !dashboardSummary || !user) {
    return <DashboardSkeleton />;
  }

  const hideBalances = user.privacy_settings.hide_balances_on_home;
  const mask = (formatted: string) => (hideBalances ? '₹•••••' : formatted);

  const togglePrivacy = async () => {
    await backend.updateProfile(user.id, {
      privacy_settings: {
        ...user.privacy_settings,
        hide_balances_on_home: !hideBalances,
      },
    });
    await refreshWorkspace();
  };

  const pct = Math.min(100, Math.max(0, dashboardSummary.budgetUtilizedPct));
  const budgetBarColor =
    dashboardSummary.budgetUtilizedPct >= 100
      ? 'bg-red-500'
      : dashboardSummary.budgetUtilizedPct >= 80
      ? 'bg-amber-400'
      : 'bg-accent';

  const recentTx = workspace.transactions.slice(0, 6);

  return (
    <div className="space-y-6">
      {user.role === 'admin' && <AdminMessModule />}

      {/* Hero Balance + Budget Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="cc-card p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted uppercase tracking-wider">Available Balance</p>
              <div className="flex items-baseline gap-3 mt-1.5">
                <span
                  className={`font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums ${
                    dashboardSummary.availableBalancePaise < 0 ? 'text-red-400' : 'text-ink'
                  }`}
                >
                  {mask(formatINR(dashboardSummary.availableBalancePaise))}
                </span>
                <button
                  type="button"
                  onClick={togglePrivacy}
                  aria-label="Toggle balance visibility"
                  className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface transition-colors"
                >
                  {hideBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-muted mt-1">
                Monthly Pocket Money: <span className="text-ink font-medium tabular-nums">{mask(formatINR(dashboardSummary.monthlyPocketMoneyPaise))}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickAction('income')}
              className="cc-btn-secondary text-xs flex items-center gap-1.5 shrink-0"
            >
              <ArrowDownLeft className="h-3.5 w-3.5 text-accent" />
              <span>Add Income</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-hairline">
            <div>
              <p className="text-[11px] text-muted">Total Monthly Income</p>
              <p className="text-base font-semibold text-accent tabular-nums mt-0.5">
                {mask(formatINR(dashboardSummary.totalMonthlyIncomePaise))}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted">Total Monthly Expenses</p>
              <p className="text-base font-semibold text-ink tabular-nums mt-0.5">
                {mask(formatINR(dashboardSummary.totalMonthlyExpensesPaise))}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] text-muted">Monthly Savings</p>
              <p
                className={`text-base font-semibold tabular-nums mt-0.5 ${
                  dashboardSummary.monthlySavingsPaise >= 0 ? 'text-accent' : 'text-red-400'
                }`}
              >
                {mask(formatINR(dashboardSummary.monthlySavingsPaise))}
              </p>
            </div>
          </div>
        </div>

        {/* Budget Progress Card */}
        <div className="cc-card p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted uppercase tracking-wider">Monthly Budget Progress</p>
              <p className="text-lg font-display font-bold text-ink tabular-nums mt-1">
                {mask(formatINR(dashboardSummary.remainingMonthlyBudgetPaise))}{' '}
                <span className="text-xs font-normal text-muted">remaining</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickAction('budgets')}
              className="text-xs font-semibold text-accent hover:underline"
            >
              Edit Limits
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                Spent {mask(formatINR(dashboardSummary.totalMonthlyExpensesPaise))} of{' '}
                {mask(formatINR(dashboardSummary.allocatedBudgetPaise))}
              </span>
              <span className="font-semibold text-ink tabular-nums">{dashboardSummary.budgetUtilizedPct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface overflow-hidden border border-hairline">
              <div
                className={`h-full rounded-full transition-all duration-500 ${budgetBarColor}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-hairline text-xs">
            <div>
              <p className="text-muted">Days Remaining</p>
              <p className="font-semibold text-ink tabular-nums mt-0.5">{dashboardSummary.daysRemaining} days</p>
            </div>
            <div>
              <p className="text-muted">Projected Month-End (Est.)</p>
              <p
                className={`font-semibold tabular-nums mt-0.5 ${
                  dashboardSummary.projectedMonthEndBalancePaise >= 0 ? 'text-ink' : 'text-red-400'
                }`}
              >
                {mask(formatINR(dashboardSummary.projectedMonthEndBalancePaise))}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Spending Velocity Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Today&apos;s Spending</p>
          <p className="text-lg font-display font-bold text-ink tabular-nums mt-1">
            {mask(formatINR(dashboardSummary.todaySpendingPaise))}
          </p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Weekly Expenditure (7d)</p>
          <p className="text-lg font-display font-bold text-ink tabular-nums mt-1">
            {mask(formatINR(dashboardSummary.weeklyExpenditurePaise))}
          </p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Daily Average Spend</p>
          <p className="text-lg font-display font-bold text-ink tabular-nums mt-1">
            {mask(formatINR(dashboardSummary.averageDailySpendPaise))}
          </p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Remaining Monthly Budget</p>
          <p
            className={`text-lg font-display font-bold tabular-nums mt-1 ${
              dashboardSummary.remainingMonthlyBudgetPaise >= 0 ? 'text-accent' : 'text-red-400'
            }`}
          >
            {mask(formatINR(dashboardSummary.remainingMonthlyBudgetPaise))}
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: 'Add Expense', icon: ArrowUpRight, action: () => onQuickAction('expense') },
            { label: 'Add Income', icon: ArrowDownLeft, action: () => onQuickAction('income') },
            { label: 'Hostel Mess', icon: Utensils, action: () => onQuickAction('mess') },
            { label: 'Evening Snacks', icon: Coffee, action: () => onQuickAction('snacks') },
            { label: 'Split Expense', icon: Users, action: () => onQuickAction('split') },
            { label: 'Analytics', icon: BarChart3, action: () => onNavigate('analytics') },
          ].map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.label}
                type="button"
                onClick={qa.action}
                className="cc-card-interactive p-3.5 flex items-center gap-2.5 text-left"
              >
                <div className="h-8 w-8 rounded-xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-ink">{qa.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Transactions + Smart Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Transactions */}
        <section className="cc-card p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Recent Transactions</h2>
              <p className="text-[11px] text-muted">Latest activity synced across mess, snacks & personal ledger</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-accent hover:underline"
            >
              View All
            </button>
          </div>

          {recentTx.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="Your ledger is clean"
              description="Record your first hostel mess meal, evening snack, or pocket money entry to start tracking."
              action={
                <button type="button" onClick={() => onQuickAction('mess')} className="cc-btn-primary text-xs">
                  Log First Mess Meal
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-hairline">
              {recentTx.map((tx) => {
                const isCredit = tx.type === 'income';
                const dateLabel = new Date(tx.occurred_at).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                });
                return (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{tx.description}</p>
                      <p className="text-[11px] text-muted">
                        {tx.category_name} · {dateLabel} · {tx.payment_method}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-semibold tabular-nums shrink-0 ${
                        isCredit ? 'text-accent' : tx.type === 'transfer' ? 'text-muted' : 'text-ink'
                      }`}
                    >
                      {isCredit ? '+' : tx.type === 'expense' ? '-' : ''}
                      {mask(formatINR(tx.amount_paise))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Smart Insights & Goals Snapshot */}
        <div className="lg:col-span-5 space-y-4">
          <section className="cc-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <h2 className="font-display text-sm font-semibold text-ink">Smart Financial Insights</h2>
              </div>
              <span className="text-[10px] font-medium text-muted">Real Ledger Rules</span>
            </div>

            <div className="space-y-2.5">
              {smartInsights.slice(0, 4).map((ins) => (
                <div
                  key={ins.id}
                  className="p-3 rounded-xl bg-surface border border-hairline space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">{ins.title}</p>
                    {ins.isEstimate && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-card border border-hairline text-muted shrink-0">
                        Estimate
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted">{ins.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="cc-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-accent" />
                <h2 className="font-display text-sm font-semibold text-ink">Savings & Budgets</h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onQuickAction('goals')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  + Goal
                </button>
              </div>
            </div>

            {workspace.savingsGoals.length === 0 ? (
              <div className="p-3 rounded-xl bg-surface border border-hairline flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <PiggyBank className="h-4 w-4 text-accent shrink-0" />
                  <p className="text-xs text-muted">Save for headphones, a laptop, or an emergency fund.</p>
                </div>
                <button
                  type="button"
                  onClick={() => onQuickAction('goals')}
                  className="cc-btn-secondary text-xs shrink-0 py-1.5 px-3"
                >
                  Create
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {workspace.savingsGoals.slice(0, 2).map((goal) => {
                  const gPct = Math.min(100, Math.round((goal.current_amount_paise * 100) / goal.target_amount_paise));
                  return (
                    <div key={goal.id} className="p-3 rounded-xl bg-surface border border-hairline space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">{goal.name}</span>
                        <span className="text-muted tabular-nums">
                          {formatINR(goal.current_amount_paise)} / {formatINR(goal.target_amount_paise)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-card overflow-hidden">
                        <div className="h-full bg-accent rounded-full" style={{ width: `${gPct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="w-full cc-btn-secondary text-xs flex items-center justify-center gap-1.5"
            >
              <TrendingUp className="h-3.5 w-3.5 text-accent" />
              <span>Open Financial & Hostel Analytics</span>
            </button>

            {user.role !== 'admin' && (
              <div className="pt-2 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setTomorrowOpen(true)}
                  className="text-accent font-medium hover:underline inline-flex items-center gap-1"
                >
                  <CalendarX2 className="h-3.5 w-3.5" />
                  <span>Tomorrow&apos;s Meals</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAction('leaves')}
                  className="text-accent font-medium hover:underline inline-flex items-center gap-1"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>My Leave Calendar</span>
                </button>
                {messBillingSummary && messBillingSummary.totalFinesPaise > 0 && (
                  <span className="text-[11px] font-semibold text-red-400 tabular-nums">
                    Fines: {formatINR(messBillingSummary.totalFinesPaise)}
                  </span>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <TomorrowCancellationModal open={tomorrowOpen} onClose={() => setTomorrowOpen(false)} />
    </div>
  );
}
