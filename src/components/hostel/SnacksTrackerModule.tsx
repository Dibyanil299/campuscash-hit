import React, { useState } from 'react';
import { Coffee, Edit3, Minus, Plus, Trash2, Zap } from 'lucide-react';
import { PAYMENT_METHODS, SUGGESTED_EVENING_SNACKS } from '../../lib/constants';
import { formatINR, multiplyPaise, paiseToInputString, rupeesToPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { PaymentMethod, SnackPurchase } from '../../types/domain';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';

export function SnacksTrackerModule() {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const snackHistory = workspace?.snackPurchases ?? [];

  const [foodName, setFoodName] = useState('');
  const [priceInput, setPriceInput] = useState(''); // NEVER prefilled/hardcoded!
  const [quantity, setQuantity] = useState(1);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<SnackPurchase | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editQty, setEditQty] = useState(1);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [deleting, setDeleting] = useState<SnackPurchase | null>(null);

  const unitPaise = rupeesToPaise(priceInput);
  const totalPaise = multiplyPaise(unitPaise, quantity);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!foodName.trim()) {
      notify('Pick a snack or enter a custom food name.', 'error');
      return;
    }
    if (unitPaise <= 0) {
      notify('Please enter the actual price paid in ₹.', 'error');
      return;
    }
    setSaving(true);
    try {
      const purchasedAt = new Date(`${date}T${time}:00`).toISOString();
      await backend.addSnackPurchase(user.id, {
        food_name: foodName.trim(),
        unit_price_paise: unitPaise,
        quantity,
        purchased_at: purchasedAt,
        notes,
        payment_method: paymentMethod,
      });
      notify(`Logged ${foodName.trim()} (${formatINR(totalPaise)}).`);
      setFoodName('');
      setPriceInput('');
      setQuantity(1);
      setNotes('');
      await refreshWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to log snack', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (s: SnackPurchase) => {
    setEditing(s);
    setEditName(s.food_name);
    setEditPrice(paiseToInputString(s.unit_price_paise_snapshot));
    setEditQty(s.quantity);
    const d = new Date(s.purchased_at);
    setEditDate(d.toISOString().slice(0, 10));
    setEditTime(d.toTimeString().slice(0, 5));
    setEditNotes(s.notes);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editing) return;
    const p = rupeesToPaise(editPrice);
    if (!editName.trim() || p <= 0 || editQty <= 0) return;
    await backend.updateSnackPurchase(user.id, editing.id, {
      food_name: editName.trim(),
      unit_price_paise_snapshot: p,
      quantity: editQty,
      purchased_at: new Date(`${editDate}T${editTime}:00`).toISOString(),
      notes: editNotes,
    });
    setEditing(null);
    await refreshWorkspace();
    notify('Snack entry updated.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-ink">What did you eat this evening?</h3>
          <p className="text-xs text-muted">
            Log evening snacks in under 10 seconds. Prices are never hardcoded—always enter the actual ₹ paid.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-surface border border-hairline text-accent self-start">
          <Zap className="h-3 w-3" />
          <span>Quick Entry</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Suggested Food Chips */}
        <div className="lg:col-span-6 cc-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Suggested Snacks & Drinks</h4>
            <span className="text-[11px] text-muted">Tap to fill name</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_EVENING_SNACKS.map((item) => {
              const active = foodName.toLowerCase() === item.toLowerCase();
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFoodName(item === 'Other' ? '' : item)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-accent text-accent-foreground border-accent'
                      : 'bg-surface border-hairline text-ink hover:border-accent/50'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Manual Price & Quick Entry Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-6 cc-card p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Food or Drink Name *</label>
            <input
              type="text"
              required
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="e.g. Chicken Roll, Ghugni, Tea, or custom item"
              className="cc-input font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Actual Price Paid (₹ / item) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="Enter ₹ paid"
                className="cc-input text-base font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Quantity</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease snack quantity"
                  className="p-2.5 rounded-xl bg-surface border border-hairline text-ink"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="flex-1 text-center font-semibold text-sm tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase snack quantity"
                  className="p-2.5 rounded-xl bg-surface border border-hairline text-ink"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="cc-input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Time</label>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="cc-input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Payment</label>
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
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes (e.g. Gate 2 stall with friends)"
            className="cc-input"
          />

          <div className="flex items-center justify-between pt-2 border-t border-hairline">
            <div>
              <p className="text-[11px] text-muted">Calculated Total</p>
              <p className="text-xl font-display font-bold text-accent tabular-nums">{formatINR(totalPaise)}</p>
            </div>
            <button type="submit" disabled={saving} className="cc-btn-primary">
              {saving ? 'Saving...' : 'Save Snack'}
            </button>
          </div>
        </form>
      </div>

      {/* Snack History */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Evening Snack History</h4>
        {snackHistory.length === 0 ? (
          <EmptyState
            icon={<Coffee className="h-5 w-5" />}
            title="No evening snacks recorded"
            description="Tap any snack suggestion or enter a custom item and price above."
          />
        ) : (
          <div className="cc-card divide-y divide-hairline overflow-hidden">
            {snackHistory.map((s) => {
              const d = new Date(s.purchased_at);
              return (
                <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {s.food_name} <span className="text-xs font-normal text-muted">× {s.quantity}</span>
                    </p>
                    <p className="text-xs text-muted">
                      {d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} ·{' '}
                      {d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} ·{' '}
                      {formatINR(s.unit_price_paise_snapshot)}/item
                      {s.notes ? ` · ${s.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-sm font-bold text-ink tabular-nums">{formatINR(s.total_paise)}</span>
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      aria-label="Edit snack"
                      className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(s)}
                      aria-label="Delete snack"
                      className="p-1.5 rounded-lg text-muted hover:text-red-400 hover:bg-surface"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Evening Snack">
        <form onSubmit={handleSaveEdit} className="space-y-3.5">
          <input
            type="text"
            required
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="cc-input"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={editPrice}
              onChange={(e) => setEditPrice(e.target.value)}
              className="cc-input tabular-nums"
            />
            <input
              type="number"
              min="1"
              required
              value={editQty}
              onChange={(e) => setEditQty(Math.max(1, Number(e.target.value)))}
              className="cc-input tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="cc-input" />
            <input type="time" value={editTime} onChange={(e) => setEditTime(e.target.value)} className="cc-input" />
          </div>
          <input
            type="text"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Notes"
            className="cc-input"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditing(null)} className="cc-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="cc-btn-primary">
              Update Snack
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Snack Entry"
        message={`Delete "${deleting?.food_name}" (${deleting ? formatINR(deleting.total_paise) : ''})?`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (!user || !deleting) return;
          await backend.deleteSnackPurchase(user.id, deleting.id);
          setDeleting(null);
          await refreshWorkspace();
          notify('Snack entry deleted.', 'info');
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
