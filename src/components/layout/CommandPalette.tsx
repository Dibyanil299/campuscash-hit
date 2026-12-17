import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarClock,
  Coffee,
  Home,
  LayoutList,
  PiggyBank,
  Search,
  Target,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import type { NavTab, QuickActionKind } from './AppShell';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onQuickAction,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onQuickAction: (action: QuickActionKind) => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const items: CommandItem[] = useMemo(
    () => [
      { id: 'mess', label: 'Log Hostel Mess Meal', hint: 'Veg, Fish, Chicken ₹70/₹90, Biryani', icon: Utensils, run: () => onQuickAction('mess') },
      { id: 'snacks', label: 'Log Evening Snack', hint: 'Quick 10-second entry', icon: Coffee, run: () => onQuickAction('snacks') },
      { id: 'expense', label: 'Add General Expense', hint: 'Food, Hostel, Academics, Personal', icon: ArrowUpRight, run: () => onQuickAction('expense') },
      { id: 'income', label: 'Add Pocket Money / Income', hint: 'Parents, Scholarship, Freelance', icon: ArrowDownLeft, run: () => onQuickAction('income') },
      { id: 'split', label: 'Split Roommate Expense', hint: 'Equal or custom room split', icon: Users, run: () => onQuickAction('split') },
      { id: 'budgets', label: 'Configure Monthly Budgets', hint: 'Mess, Snacks & category caps', icon: PiggyBank, run: () => onQuickAction('budgets') },
      { id: 'goals', label: 'Manage Savings Goals', hint: 'Laptop, Headphones, Emergency Fund', icon: Target, run: () => onQuickAction('goals') },
      { id: 'recurring', label: 'Recurring Bills & Recharges', hint: 'Monthly / Weekly reminders', icon: CalendarClock, run: () => onQuickAction('recurring') },
      { id: 'nav-home', label: 'Go to Home Dashboard', hint: 'Balance & Smart Insights', icon: Home, run: () => onNavigate('home') },
      { id: 'nav-tx', label: 'Go to Transactions', hint: 'Search, filter & CSV export', icon: LayoutList, run: () => onNavigate('transactions') },
      { id: 'nav-analytics', label: 'Go to Analytics', hint: 'Daily, Weekly, Monthly charts', icon: BarChart3, run: () => onNavigate('analytics') },
      { id: 'nav-hostel', label: 'Go to Hostel Mode', hint: 'All 5 HIT Hostel modules', icon: Building2, run: () => onNavigate('hostel') },
      { id: 'nav-profile', label: 'Go to Profile & Settings', hint: 'Theme, Privacy & Data export', icon: User, run: () => onNavigate('profile') },
    ],
    [onNavigate, onQuickAction]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => `${i.label} ${i.hint}`.toLowerCase().includes(q));
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
    >
      <div
        className="w-full max-w-lg cc-card shadow-soft overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-hairline">
          <Search className="h-4 w-4 text-muted shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
            placeholder="Type a command (e.g. Mess, Snack, Split, CSV, Budget)..."
            className="w-full bg-transparent text-sm text-ink focus:outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-surface border border-hairline text-muted">ESC</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-hairline">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted">No matching commands.</p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-surface/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 text-accent shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink truncate">{item.label}</p>
                      <p className="text-[11px] text-muted truncate">{item.hint}</p>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
