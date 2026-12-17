import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../../lib/constants';
import { uploadPrivateMedia } from '../../lib/media';
import { paiseToInputString, rupeesToPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { PaymentMethod, Transaction } from '../../types/domain';
import { Modal } from '../ui/Primitives';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  editing?: Transaction | null;
}

export function TransactionModal({ open, onClose, editing }: TransactionModalProps) {
  const { user, refreshWorkspace, notify } = useApp();
  const [amount, setAmount] = useState('');
  const [categoryName, setCategoryName] = useState(EXPENSE_CATEGORIES[2].name); // Outside Food default
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setAmount(paiseToInputString(editing.amount_paise));
      setCategoryName(editing.category_name);
      setDescription(editing.description);
      const d = new Date(editing.occurred_at);
      setDate(d.toISOString().slice(0, 10));
      setTime(d.toTimeString().slice(0, 5));
      setPaymentMethod(editing.payment_method);
      setNotes(editing.notes);
      setReceiptUrl(editing.receipt_url);
    } else {
      setAmount('');
      setCategoryName('Outside Food');
      setDescription('');
      setDate(new Date().toISOString().slice(0, 10));
      setTime(new Date().toTimeString().slice(0, 5));
      setPaymentMethod('UPI');
      setNotes('');
      setReceiptUrl('');
    }
  }, [editing, open]);

  const handleReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 4 * 1024 * 1024) {
      notify('Receipt image must be under 4 MB', 'error');
      return;
    }
    try {
      const storedUrl = await uploadPrivateMedia('receipts', user.id, file);
      setReceiptUrl(storedUrl);
      notify('Receipt attached.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Receipt upload failed', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const paise = rupeesToPaise(amount);
    if (paise <= 0) {
      notify('Please enter a valid positive amount in ₹.', 'error');
      return;
    }
    const catDef = EXPENSE_CATEGORIES.find((c) => c.name === categoryName);
    const occurredAt = new Date(`${date}T${time}:00`).toISOString();

    setSaving(true);
    try {
      if (editing) {
        await backend.updateTransaction(user.id, editing.id, {
          amount_paise: paise,
          category_name: categoryName,
          category_group: catDef?.group ?? editing.category_group,
          description: description.trim() || categoryName,
          occurred_at: occurredAt,
          payment_method: paymentMethod,
          notes,
          receipt_url: receiptUrl,
        });
        notify('Transaction updated.');
      } else {
        await backend.addTransaction(user.id, {
          type: 'expense',
          category_name: categoryName,
          category_group: catDef?.group ?? 'PERSONAL',
          description: description.trim() || categoryName,
          amount_paise: paise,
          occurred_at: occurredAt,
          payment_method: paymentMethod,
          notes,
          receipt_url: receiptUrl,
        });
        notify('Expense recorded.');
      }
      await refreshWorkspace();
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save transaction', 'error');
    } finally {
      setSaving(false);
    }
  };

  const groupedCategories = ['FOOD', 'HOSTEL', 'ACADEMICS', 'PERSONAL'] as const;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Transaction' : 'Add Expense'}
      subtitle="Exact ₹ rupee accounting across HIT Haldia categories"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Amount (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 120"
              className="cc-input text-base font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Category *</label>
            <select value={categoryName} onChange={(e) => setCategoryName(e.target.value)} className="cc-input">
              {groupedCategories.map((grp) => (
                <optgroup key={grp} label={grp}>
                  {EXPENSE_CATEGORIES.filter((c) => c.group === grp).map((c) => (
                    <option key={c.slug} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1">Description *</label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Spiral binding & lab printout near HIT gate"
            className="cc-input"
          />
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

        <div>
          <label className="block text-xs font-medium text-muted mb-1">Notes (Optional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any extra context"
            className="cc-input"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-accent cursor-pointer hover:underline">
            <Upload className="h-3.5 w-3.5" />
            <span>{receiptUrl ? 'Receipt attached (replace)' : 'Attach receipt image (optional)'}</span>
            <input type="file" accept="image/*" onChange={handleReceipt} className="hidden" />
          </label>
          {receiptUrl && (
            <button type="button" onClick={() => setReceiptUrl('')} className="text-xs text-muted hover:text-red-400">
              Remove
            </button>
          )}
        </div>

        <div className="flex justify-end gap-2.5 pt-2 border-t border-hairline">
          <button type="button" onClick={onClose} className="cc-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="cc-btn-primary">
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
