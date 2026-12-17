import React, { useMemo, useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { DEFAULT_BUDGET_CATEGORIES, GOAL_SUGGESTIONS, INCOME_SOURCES, PAYMENT_METHODS } from '../../lib/constants';
import { calcPercentage, formatINR, paiseToInputString, rupeesToPaise, sumPaise } from '../../lib/money';
import { isSameMonth } from '../../lib/analytics';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { IncomeSource, PaymentMethod } from '../../types/domain';
import { Modal } from '../ui/Primitives';

export function IncomeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, workspace, selectedMonth, refreshWorkspace, notify } = useApp();
  const [source, setSource] = useState<IncomeSource>('parents');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [accountName, setAccountName] = useState('Primary UPI');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const monthIncome = useMemo(
    () =>
      (workspace?.incomeRecords ?? []).filter((r) => r.received_date.slice(0, 7) === selectedMonth),
    [workspace, selectedMonth]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const paise = rupeesToPaise(amount);
    if (paise <= 0) {
      notify('Enter a valid amount in ₹', 'error');
      return;
    }
    setSaving(true);
    try {
      await backend.addIncomeRecord(user.id, {
        source,
        title: title.trim() || INCOME_SOURCES.find((s) => s.value === source)?.label || 'Income',
        amount_paise: paise,
        received_date: receivedDate,
        account_name: accountName,
        is_internal_transfer: source === 'transfer',
        notes,
        payment_method: paymentMethod,
      });
      setTitle('');
      setAmount('');
      setNotes('');
      await refreshWorkspace();
      notify(source === 'transfer' ? 'Internal transfer logged (excluded from income totals).' : 'Income recorded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to record income', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pocket Money & Income"
      subtitle="Transfers between your own accounts are excluded to prevent double-counting."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-3.5 p-4 rounded-xl bg-surface border border-hairline">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as IncomeSource)}
                className="cc-input"
              >
                {INCOME_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 2000"
                className="cc-input tabular-nums font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-muted mb-1">Title / Description</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. December Allowance from Home"
                className="cc-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Received Date</label>
              <input
                type="date"
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="cc-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Account (e.g. SBI / GPay)"
              className="cc-input"
            />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="cc-input"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="cc-btn-primary text-xs">
              {saving ? 'Saving...' : source === 'transfer' ? 'Log Self Transfer' : 'Record Income'}
            </button>
          </div>
        </form>

        {/* Income History & Calendar List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-accent" />
              Income Calendar ({selectedMonth})
            </span>
            <span className="text-muted">
              Monthly Pocket Money: <strong className="text-ink">{formatINR(user?.monthly_pocket_money_paise ?? 0)}</strong>
            </span>
          </div>

          {monthIncome.length === 0 ? (
            <p className="text-xs text-muted py-4 text-center">No extra income records logged for {selectedMonth}.</p>
          ) : (
            <div className="divide-y divide-hairline border border-hairline rounded-xl overflow-hidden">
              {monthIncome.map((inc) => (
                <div key={inc.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-card">
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      {inc.title}{' '}
                      {inc.is_internal_transfer && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface text-muted ml-1">
                          Self Transfer (Not Income)
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-muted">
                      {inc.received_date} · {inc.account_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold tabular-nums ${inc.is_internal_transfer ? 'text-muted' : 'text-accent'}`}>
                      {inc.is_internal_transfer ? '' : '+'}
                      {formatINR(inc.amount_paise)}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        await backend.deleteIncomeRecord(user.id, inc.id);
                        await refreshWorkspace();
                      }}
                      aria-label="Delete income"
                      className="text-muted hover:text-red-400 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function BudgetsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, workspace, selectedMonth, refreshWorkspace, notify } = useApp();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [customLabel, setCustomLabel] = useState('');
  const [customLimit, setCustomLimit] = useState('');

  const rows = useMemo(() => {
    const existing = (workspace?.budgets ?? []).filter((b) => b.month_key === selectedMonth);
    const map = new Map(existing.map((b) => [b.category_slug, b]));
    const merged: { slug: string; label: string; limitPaise: number }[] = DEFAULT_BUDGET_CATEGORIES.map((def) => ({
      slug: def.slug,
      label: def.label,
      limitPaise: map.get(def.slug)?.limit_paise ?? 0,
    }));
    for (const ex of existing) {
      if (!merged.some((m) => m.slug === ex.category_slug)) {
        merged.push({ slug: ex.category_slug, label: ex.category_label, limitPaise: ex.limit_paise });
      }
    }
    return merged;
  }, [workspace, selectedMonth]);

  const monthExpenses = useMemo(
    () =>
      (workspace?.transactions ?? []).filter(
        (t) => t.type === 'expense' && isSameMonth(t.occurred_at, selectedMonth)
      ),
    [workspace, selectedMonth]
  );

  const spentForSlug = (slug: string, label: string) => {
    if (slug === 'total') return sumPaise(monthExpenses.map((t) => t.amount_paise));
    if (slug === 'personal') {
      return sumPaise(monthExpenses.filter((t) => t.category_group === 'PERSONAL').map((t) => t.amount_paise));
    }
    return sumPaise(
      monthExpenses
        .filter((t) => t.category_name.toLowerCase() === label.toLowerCase())
        .map((t) => t.amount_paise)
    );
  };

  const handleSaveRow = async (slug: string, label: string, currentPaise: number) => {
    if (!user) return;
    const raw = drafts[slug] ?? paiseToInputString(currentPaise);
    const paise = rupeesToPaise(raw);
    await backend.upsertBudgetLimit(user.id, selectedMonth, slug, label, paise);
    await refreshWorkspace();
    notify(`Updated ${label} budget to ${formatINR(paise)}.`);
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !customLabel.trim()) return;
    const slug = customLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const paise = rupeesToPaise(customLimit || '0');
    await backend.upsertBudgetLimit(user.id, selectedMonth, slug, customLabel.trim(), paise);
    setCustomLabel('');
    setCustomLimit('');
    await refreshWorkspace();
    notify(`Saved budget for ${customLabel.trim()}.`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Budget Limits (${selectedMonth})`}
      subtitle="Customize monthly total and category spending limits"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="space-y-2.5">
          {rows.map((r) => {
            const spent = spentForSlug(r.slug, r.label);
            const pct = r.limitPaise > 0 ? calcPercentage(spent, r.limitPaise) : 0;
            const val = drafts[r.slug] ?? paiseToInputString(r.limitPaise);
            return (
              <div key={r.slug} className="p-3.5 rounded-xl bg-surface border border-hairline space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-ink">{r.label}</p>
                    <p className="text-[11px] text-muted tabular-nums">
                      Spent: {formatINR(spent)}
                      {r.limitPaise > 0
                        ? ` · Remaining: ${formatINR(r.limitPaise - spent)} (${pct}%)`
                        : ' · No limit set'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={val}
                      onChange={(e) => setDrafts((d) => ({ ...d, [r.slug]: e.target.value }))}
                      className="cc-input w-28 py-1.5 text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRow(r.slug, r.label, r.limitPaise)}
                      className="cc-btn-secondary py-1.5 px-3 text-xs"
                    >
                      Save
                    </button>
                  </div>
                </div>
                {r.limitPaise > 0 && (
                  <div className="h-1.5 w-full rounded-full bg-card overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-400' : 'bg-accent'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddCustom} className="pt-3 border-t border-hairline flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="Custom category (e.g. Outside Food)"
            className="cc-input flex-1"
          />
          <input
            type="number"
            min="0"
            value={customLimit}
            onChange={(e) => setCustomLimit(e.target.value)}
            placeholder="Limit ₹"
            className="cc-input sm:w-32 tabular-nums"
          />
          <button type="submit" className="cc-btn-primary text-xs flex items-center justify-center gap-1">
            <Plus className="h-3.5 w-3.5" />
            <span>Add Limit</span>
          </button>
        </form>
      </div>
    </Modal>
  );
}

export function GoalsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [topUpMap, setTopUpMap] = useState<Record<string, string>>({});

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const targetPaise = rupeesToPaise(target);
    const currentPaise = rupeesToPaise(current || '0');
    if (!name.trim() || targetPaise <= 0) {
      notify('Enter a goal name and valid target amount.', 'error');
      return;
    }
    await backend.addSavingsGoal(user.id, {
      name: name.trim(),
      target_amount_paise: targetPaise,
      current_amount_paise: currentPaise,
      target_date: targetDate,
      category_icon: 'target',
    });
    setName('');
    setTarget('');
    setCurrent('0');
    setTargetDate('');
    await refreshWorkspace();
    notify('Savings goal created.');
  };

  const handleTopUp = async (id: string, currentPaise: number) => {
    if (!user) return;
    const addPaise = rupeesToPaise(topUpMap[id] ?? '0');
    if (addPaise <= 0) return;
    await backend.updateSavingsGoal(user.id, id, { current_amount_paise: currentPaise + addPaise });
    setTopUpMap((m) => ({ ...m, [id]: '' }));
    await refreshWorkspace();
    notify(`Added ${formatINR(addPaise)} to savings goal.`);
  };

  return (
    <Modal open={open} onClose={onClose} title="Savings Goals" subtitle="Track personal student milestones" maxWidth="max-w-2xl">
      <div className="space-y-5">
        <form onSubmit={handleCreate} className="p-4 rounded-xl bg-surface border border-hairline space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {GOAL_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setName(s)}
                className="px-2.5 py-1 rounded-lg bg-card border border-hairline text-[11px] text-muted hover:text-ink"
              >
                {s}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Goal name"
              className="cc-input sm:col-span-2"
            />
            <input
              type="number"
              required
              min="1"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Target ₹"
              className="cc-input tabular-nums"
            />
            <input
              type="number"
              min="0"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder="Saved ₹"
              className="cc-input tabular-nums"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="cc-input max-w-[180px]"
            />
            <button type="submit" className="cc-btn-primary text-xs">
              Create Goal
            </button>
          </div>
        </form>

        <div className="space-y-3">
          {(workspace?.savingsGoals ?? []).map((g) => {
            const pct = Math.min(100, calcPercentage(g.current_amount_paise, g.target_amount_paise));
            const remaining = Math.max(0, g.target_amount_paise - g.current_amount_paise);
            return (
              <div key={g.id} className="p-4 rounded-xl bg-surface border border-hairline space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-ink">{g.name}</h4>
                    <p className="text-xs text-muted tabular-nums">
                      Saved {formatINR(g.current_amount_paise)} of {formatINR(g.target_amount_paise)} · Remaining{' '}
                      {formatINR(remaining)}
                      {g.target_date ? ` · By ${g.target_date}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) return;
                      await backend.deleteSavingsGoal(user.id, g.id);
                      await refreshWorkspace();
                    }}
                    className="text-muted hover:text-red-400 p-1"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="h-2 w-full rounded-full bg-card overflow-hidden">
                  <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    min="1"
                    value={topUpMap[g.id] ?? ''}
                    onChange={(e) => setTopUpMap((m) => ({ ...m, [g.id]: e.target.value }))}
                    placeholder="Add ₹"
                    className="cc-input max-w-[130px] py-1.5 text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleTopUp(g.id, g.current_amount_paise)}
                    className="cc-btn-secondary py-1.5 px-3 text-xs"
                  >
                    Add Savings
                  </button>
                  <span className="ml-auto text-xs font-semibold text-accent tabular-nums">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
