import React, { useMemo, useState } from 'react';
import { Package, Trash2 } from 'lucide-react';
import { HOSTEL_ESSENTIAL_TYPES, PAYMENT_METHODS } from '../../lib/constants';
import { getDateKey, isSameMonth } from '../../lib/analytics';
import { formatINR, rupeesToPaise, sumPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { HostelEssentialType, PaymentMethod } from '../../types/domain';
import { EmptyState } from '../ui/Primitives';

export function LaundryEssentialsModule() {
  const { user, workspace, selectedMonth, refreshWorkspace, notify } = useApp();
  const records = workspace?.hostelExpenses ?? [];

  const [itemType, setItemType] = useState<HostelEssentialType>('Laundry');
  const [customName, setCustomName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    const now = new Date();
    const todayKey = getDateKey(now);
    const weekAgo = new Date(now);
    weekAgo.setHours(0, 0, 0, 0);
    weekAgo.setDate(weekAgo.getDate() - 6);

    const daily = sumPaise(records.filter((r) => getDateKey(r.purchased_at) === todayKey).map((r) => r.amount_paise));
    const weekly = sumPaise(
      records.filter((r) => new Date(r.purchased_at) >= weekAgo && new Date(r.purchased_at) <= now).map((r) => r.amount_paise)
    );
    const monthly = sumPaise(records.filter((r) => isSameMonth(r.purchased_at, selectedMonth)).map((r) => r.amount_paise));
    return { daily, weekly, monthly };
  }, [records, selectedMonth]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const paise = rupeesToPaise(amount);
    if (paise <= 0) {
      notify('Enter a valid amount in ₹.', 'error');
      return;
    }
    setSaving(true);
    try {
      await backend.addHostelExpense(user.id, {
        item_type: itemType,
        custom_name: customName.trim() || itemType,
        amount_paise: paise,
        purchased_at: new Date(`${date}T12:00:00`).toISOString(),
        notes,
        payment_method: paymentMethod,
      });
      setCustomName('');
      setAmount('');
      setNotes('');
      await refreshWorkspace();
      notify('Hostel essential logged.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to log hostel expense', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-lg sm:text-xl font-bold text-ink">Laundry & Hostel Essentials</h3>
        <p className="text-xs text-muted">
          Track laundry, ironing, toiletries, cleaning supplies, and drinking water jars.
        </p>
      </div>

      {/* Daily / Weekly / Monthly Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Today</p>
          <p className="text-lg font-display font-bold text-ink tabular-nums mt-1">{formatINR(stats.daily)}</p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Last 7 Days</p>
          <p className="text-lg font-display font-bold text-ink tabular-nums mt-1">{formatINR(stats.weekly)}</p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Month ({selectedMonth})</p>
          <p className="text-lg font-display font-bold text-accent tabular-nums mt-1">{formatINR(stats.monthly)}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="cc-card p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {HOSTEL_ESSENTIAL_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setItemType(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                itemType === t
                  ? 'bg-accent text-accent-foreground border-accent'
                  : 'bg-surface border-hairline text-ink hover:border-accent/50'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder={`Custom name (default: ${itemType})`}
            className="cc-input sm:col-span-2"
          />
          <input
            type="number"
            step="0.01"
            min="1"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Price ₹"
            className="cc-input tabular-nums font-semibold"
          />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="cc-input" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="cc-input sm:col-span-2"
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="cc-btn-primary">
            {saving ? 'Recording...' : 'Record Essential'}
          </button>
        </div>
      </form>

      {records.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No laundry or essentials logged"
          description="Use the quick tags above to record laundry, drinking water, or toiletries."
        />
      ) : (
        <div className="cc-card divide-y divide-hairline overflow-hidden">
          {records.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">{r.custom_name}</p>
                <p className="text-xs text-muted">
                  {r.item_type} · {new Date(r.purchased_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                  {r.notes ? ` · ${r.notes}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-ink tabular-nums">{formatINR(r.amount_paise)}</span>
                <button
                  type="button"
                  onClick={async () => {
                    if (!user) return;
                    await backend.deleteHostelExpense(user.id, r.id);
                    await refreshWorkspace();
                    notify('Entry removed.', 'info');
                  }}
                  aria-label="Delete essential"
                  className="p-1.5 rounded-lg text-muted hover:text-red-400 hover:bg-surface"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
