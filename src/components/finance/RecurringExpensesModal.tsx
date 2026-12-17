import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../../lib/constants';
import { formatINR, rupeesToPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { RecurringExpense } from '../../types/domain';
import { Modal } from '../ui/Primitives';

export function RecurringExpensesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const [title, setTitle] = useState('');
  const [categoryName, setCategoryName] = useState('Mobile Recharge');
  const [amount, setAmount] = useState('');
  const [cadence, setCadence] = useState<'weekly' | 'monthly'>('monthly');
  const [nextDueDate, setNextDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const items = workspace?.recurringExpenses ?? [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const paise = rupeesToPaise(amount);
    if (!title.trim() || paise <= 0) {
      notify('Enter a title and positive ₹ amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await backend.addRecurringExpense(user.id, {
        title: title.trim(),
        category_name: categoryName,
        amount_paise: paise,
        cadence,
        next_due_date: nextDueDate,
      });
      setTitle('');
      setAmount('');
      await refreshWorkspace();
      notify('Recurring expense added.');
    } finally {
      setSaving(false);
    }
  };

  const handlePayNow = async (rec: RecurringExpense) => {
    if (!user) return;
    const catDef = EXPENSE_CATEGORIES.find((c) => c.name === rec.category_name);
    await backend.addTransaction(user.id, {
      type: 'expense',
      category_name: rec.category_name,
      category_group: catDef?.group ?? 'PERSONAL',
      description: `${rec.title} (Recurring)`,
      amount_paise: rec.amount_paise,
      occurred_at: new Date().toISOString(),
      payment_method: 'UPI',
      notes: `Cadence: ${rec.cadence}`,
    });
    await refreshWorkspace();
    notify(`Logged ${rec.title} (${formatINR(rec.amount_paise)}) to expenses.`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Recurring Expenses"
      subtitle="Track hostel rent, mess advance, Wi-Fi, and mobile recharges"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <form onSubmit={handleCreate} className="p-4 rounded-xl bg-surface border border-hairline space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Jio 5G Recharge, Hostel Wi-Fi"
              className="cc-input"
            />
            <select value={categoryName} onChange={(e) => setCategoryName(e.target.value)} className="cc-input">
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="number"
              required
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount ₹"
              className="cc-input tabular-nums font-semibold"
            />
            <select value={cadence} onChange={(e) => setCadence(e.target.value as 'weekly' | 'monthly')} className="cc-input">
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
            </select>
            <input
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="cc-input"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="cc-btn-primary text-xs inline-flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>{saving ? 'Adding...' : 'Add Recurring Schedule'}</span>
            </button>
          </div>
        </form>

        {items.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted border border-hairline rounded-xl bg-surface/40">
            No recurring bills added yet. Add monthly recharges, Wi-Fi, or mess advances above.
          </div>
        ) : (
          <div className="divide-y divide-hairline border border-hairline rounded-xl overflow-hidden">
            {items.map((rec) => (
              <div key={rec.id} className="p-3.5 flex items-center justify-between gap-3 bg-card">
                <div className="flex items-center gap-3 min-w-0">
                  <CalendarClock className="h-4 w-4 text-accent shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate">{rec.title}</p>
                    <p className="text-[11px] text-muted">
                      {rec.category_name} · <span className="capitalize">{rec.cadence}</span> · Due {rec.next_due_date}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-ink tabular-nums">{formatINR(rec.amount_paise)}</span>
                  <button
                    type="button"
                    onClick={() => handlePayNow(rec)}
                    className="cc-btn-secondary py-1 px-2.5 text-[11px] inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="h-3 w-3 text-accent" />
                    <span>Log Paid</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) return;
                      await backend.deleteRecurringExpense(user.id, rec.id);
                      await refreshWorkspace();
                    }}
                    aria-label="Delete recurring expense"
                    className="p-1 text-muted hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
