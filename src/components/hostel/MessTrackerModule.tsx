import React, { useEffect, useState } from 'react';
import { AlertCircle, CalendarX2, Check, Edit3, Minus, Plus, Settings2, Trash2, Utensils, X } from 'lucide-react';
import { PAYMENT_METHODS } from '../../lib/constants';
import { MESS_MEAL_TYPES } from '../../lib/messRules';
import { formatINR, multiplyPaise, paiseToInputString, rupeesToPaise, sumPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { CustomMealLineItem, FoodItem, MealTime, MessMealType, MessPurchase, PaymentMethod } from '../../types/domain';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';

const GROUP_BADGE: Record<string, string> = {
  VEG: 'VEG',
  EGG: 'EGG',
  FISH: 'FISH',
  CHICKEN: 'CHICKEN',
  BIRYANI: 'BIRYANI',
  FRIED_RICE: 'FRIED RICE',
};

export function MessTrackerModule({
  onOpenTomorrowCancel,
}: {
  onOpenTomorrowCancel?: () => void;
} = {}) {
  const { user, workspace, messBillingSummary, refreshWorkspace, notify } = useApp();
  const messItems = (workspace?.foodItems ?? []).filter((f) => f.module === 'mess');
  const messHistory = workspace?.messPurchases ?? [];
  const finesHistory = workspace?.missedMealFines ?? [];
  const messSettings = workspace?.messSettings;

  const [entryMode, setEntryMode] = useState<'preset' | 'custom'>('preset');
  const [selectedId, setSelectedId] = useState<string>('');
  const [priceInput, setPriceInput] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [mealTime, setMealTime] = useState<MealTime>(() => {
    const h = new Date().getHours();
    if (h < 11) return 'breakfast';
    if (h < 16) return 'lunch';
    if (h < 19) return 'evening_snacks';
    return 'dinner';
  });
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Custom free-text multi-item meal state
  const [customMealType, setCustomMealType] = useState<MessMealType>('breakfast');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customBillingScope, setCustomBillingScope] = useState<'mess' | 'outside'>('mess');
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [customItemQty, setCustomItemQty] = useState(1);
  const [customItems, setCustomItems] = useState<CustomMealLineItem[]>([]);
  const [customPaymentMethod, setCustomPaymentMethod] = useState<PaymentMethod>('UPI');
  const [customNotes, setCustomNotes] = useState('');

  // Price configuration modal
  const [priceConfigOpen, setPriceConfigOpen] = useState(false);
  const [configDrafts, setConfigDrafts] = useState<Record<string, string>>({});

  // Edit / Delete purchase
  const [editingPurchase, setEditingPurchase] = useState<MessPurchase | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editQty, setEditQty] = useState(1);
  const [editMealTime, setEditMealTime] = useState<MealTime>('lunch');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCustomItems, setEditCustomItems] = useState<CustomMealLineItem[]>([]);
  const [editNewItemName, setEditNewItemName] = useState('');
  const [editNewItemPrice, setEditNewItemPrice] = useState('');
  const [deletingPurchase, setDeletingPurchase] = useState<MessPurchase | null>(null);

  const selectedItem: FoodItem | undefined = messItems.find((i) => i.id === selectedId) ?? messItems[0];

  useEffect(() => {
    if (selectedItem && !selectedId) {
      setSelectedId(selectedItem.id);
      setPriceInput(paiseToInputString(selectedItem.current_price_paise ?? 0));
    }
  }, [selectedItem, selectedId]);

  const handleSelectMeal = (item: FoodItem) => {
    setSelectedId(item.id);
    setPriceInput(paiseToInputString(item.current_price_paise ?? 0));
    setQuantity(1);
  };

  const unitPaise = rupeesToPaise(priceInput);
  const totalPaise = multiplyPaise(unitPaise, quantity);

  const handleRecordPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedItem) return;
    if (unitPaise <= 0 || quantity <= 0) {
      notify('Enter a valid meal price and quantity.', 'error');
      return;
    }
    setSaving(true);
    try {
      const nowTime = new Date().toTimeString().slice(0, 8);
      const purchasedAt = new Date(`${date}T${nowTime}`).toISOString();
      await backend.addMessPurchase(user.id, {
        food_item_id: selectedItem.id,
        unit_price_paise: unitPaise,
        quantity,
        meal_time: mealTime,
        purchased_at: purchasedAt,
        notes,
        payment_method: paymentMethod,
      });
      setNotes('');
      setQuantity(1);
      await refreshWorkspace();
      notify(`Logged ${selectedItem.name} (${formatINR(totalPaise)}).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to log mess purchase', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMenuPrices = async () => {
    if (!user) return;
    for (const item of messItems) {
      const draft = configDrafts[item.id];
      if (draft === undefined) continue;
      const newPaise = rupeesToPaise(draft);
      if (newPaise > 0 && newPaise !== item.current_price_paise) {
        await backend.updateFoodItemPrice(user.id, item.id, newPaise);
        if (item.id === selectedItem?.id) {
          setPriceInput(paiseToInputString(newPaise));
        }
      }
    }
    setPriceConfigOpen(false);
    await refreshWorkspace();
    notify('Menu prices updated. Past transactions remain unchanged.');
  };

  const openEditModal = (p: MessPurchase) => {
    setEditingPurchase(p);
    setEditPrice(paiseToInputString(p.unit_price_paise_snapshot));
    setEditQty(p.quantity);
    setEditMealTime(p.meal_time);
    setEditDate(p.purchased_at.slice(0, 10));
    setEditNotes(p.notes);
    setEditCustomItems(p.is_custom && p.custom_items ? [...p.custom_items] : []);
    setEditNewItemName('');
    setEditNewItemPrice('');
  };

  const handleUpdatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingPurchase) return;
    if (editingPurchase.is_custom) {
      if (editCustomItems.length === 0) {
        notify('Keep at least one food item.', 'error');
        return;
      }
      await backend.updateCustomMessPurchase(user.id, editingPurchase.id, {
        meal_time: editMealTime,
        purchased_at: new Date(`${editDate}T12:00:00`).toISOString(),
        custom_items: editCustomItems,
        notes: editNotes,
      });
    } else {
      const pPaise = rupeesToPaise(editPrice);
      if (pPaise <= 0 || editQty <= 0) return;
      await backend.updateMessPurchase(user.id, editingPurchase.id, {
        unit_price_paise_snapshot: pPaise,
        quantity: editQty,
        meal_time: editMealTime,
        purchased_at: new Date(`${editDate}T12:00:00`).toISOString(),
        notes: editNotes,
      });
    }
    setEditingPurchase(null);
    await refreshWorkspace();
    notify('Mess purchase updated.');
  };

  const handleAddCustomLine = () => {
    const p = rupeesToPaise(customItemPrice);
    if (!customItemName.trim() || p <= 0) {
      notify('Enter a food name and valid ₹ price.', 'error');
      return;
    }
    setCustomItems((prev) => [
      ...prev,
      { name: customItemName.trim(), price_paise: p, quantity: Math.max(1, customItemQty) },
    ]);
    setCustomItemName('');
    setCustomItemPrice('');
    setCustomItemQty(1);
  };

  const customDraftTotalPaise = (() => {
    const existing = sumPaise(customItems.map((i) => multiplyPaise(i.price_paise, i.quantity)));
    const pendingPrice = rupeesToPaise(customItemPrice);
    const pending =
      customItemName.trim() && pendingPrice > 0 ? multiplyPaise(pendingPrice, Math.max(1, customItemQty)) : 0;
    return existing + pending;
  })();

  const handleRecordCustomMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const allItems = [...customItems];
    const pendingPrice = rupeesToPaise(customItemPrice);
    if (customItemName.trim() && pendingPrice > 0) {
      allItems.push({
        name: customItemName.trim(),
        price_paise: pendingPrice,
        quantity: Math.max(1, customItemQty),
      });
    }
    if (allItems.length === 0) {
      notify('Add at least one food item and its price in ₹.', 'error');
      return;
    }

    setSaving(true);
    try {
      const nowTime = new Date().toTimeString().slice(0, 8);
      const purchasedAt = new Date(`${customDate}T${nowTime}`).toISOString();
      const total = sumPaise(allItems.map((i) => multiplyPaise(i.price_paise, i.quantity)));
      const summary = allItems
        .map((i) => (i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name))
        .join(', ');

      if (customBillingScope === 'outside') {
        await backend.addTransaction(user.id, {
          type: 'expense',
          category_name: 'Outside Food',
          category_group: 'FOOD',
          description: `${MESS_MEAL_TYPES.find((m) => m.id === customMealType)?.label ?? 'Meal'}: ${summary}`,
          amount_paise: total,
          occurred_at: purchasedAt,
          payment_method: customPaymentMethod,
          notes: customNotes,
        });
        notify(`Recorded Outside Food (${formatINR(total)}) as personal expenditure.`);
      } else {
        await backend.addCustomMessPurchase(user.id, {
          meal_time: customMealType,
          purchased_at: purchasedAt,
          custom_items: allItems,
          notes: customNotes,
          payment_method: customPaymentMethod,
        });
        notify(`Recorded Hostel Mess ${customMealType.replace('_', ' ')} (${formatINR(total)}).`);
      }

      setCustomItems([]);
      setCustomItemName('');
      setCustomItemPrice('');
      setCustomItemQty(1);
      setCustomNotes('');
      await refreshWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save custom meal', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Prompt */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-ink">What did you have today?</h3>
          <p className="text-xs text-muted">
            HIT Hostel Mess Tracker · Separate Normal/Special Fish & Chicken ₹70/₹90 tracking with historical price snapshots.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {onOpenTomorrowCancel && (
            <button
              type="button"
              onClick={onOpenTomorrowCancel}
              className="cc-btn-secondary text-xs flex items-center gap-1.5"
            >
              <CalendarX2 className="h-3.5 w-3.5 text-accent" />
              <span>Tomorrow&apos;s Meals</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const init: Record<string, string> = {};
              messItems.forEach((m) => {
                init[m.id] = paiseToInputString(m.current_price_paise ?? 0);
              });
              setConfigDrafts(init);
              setPriceConfigOpen(true);
            }}
            className="cc-btn-secondary text-xs flex items-center gap-1.5"
          >
            <Settings2 className="h-3.5 w-3.5 text-accent" />
            <span>Configure Mess Prices</span>
          </button>
        </div>
      </div>

      {/* Operational Status Banner (if breakfast or snacks permanently cancelled) */}
      {(messSettings?.breakfast_status === 'permanently_cancelled' ||
        messSettings?.evening_snacks_status === 'permanently_cancelled') && (
        <div className="p-3 rounded-xl bg-surface border border-hairline flex items-center gap-2.5 text-xs text-muted">
          <AlertCircle className="h-4 w-4 text-accent shrink-0" />
          <span>
            HIT Mess Notice:{' '}
            {messSettings.breakfast_status === 'permanently_cancelled' && 'Breakfast is permanently cancelled '}
            {messSettings.breakfast_status === 'permanently_cancelled' &&
              messSettings.evening_snacks_status === 'permanently_cancelled' &&
              'and '}
            {messSettings.evening_snacks_status === 'permanently_cancelled' &&
              'Evening Snacks are permanently cancelled '}
            (missed-meal fines automatically disabled).
          </span>
        </div>
      )}

      {/* Entry Mode Switcher: Preset Mess Thali vs Custom Meal Entry */}
      <div className="flex items-center gap-2 p-1 rounded-xl bg-surface border border-hairline w-fit">
        <button
          type="button"
          onClick={() => setEntryMode('preset')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            entryMode === 'preset' ? 'bg-card text-ink border border-hairline shadow-card' : 'text-muted hover:text-ink'
          }`}
        >
          Preset Mess Thalis
        </button>
        <button
          type="button"
          onClick={() => setEntryMode('custom')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            entryMode === 'custom' ? 'bg-card text-ink border border-hairline shadow-card' : 'text-muted hover:text-ink'
          }`}
        >
          Custom Food & Breakfast Entry
        </button>
      </div>

      {entryMode === 'custom' ? (
        <form onSubmit={handleRecordCustomMeal} className="cc-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-hairline">
            <div>
              <h4 className="text-sm font-semibold text-ink">Custom Meal & Multi-Item Food Entry</h4>
              <p className="text-xs text-muted">
                Enter any food item (e.g., Paratha ₹30, Tea ₹10, Maggi ₹30) under Breakfast, Lunch, Evening Snacks, or Dinner.
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted">Meal Total</p>
              <p className="text-2xl font-display font-bold text-accent tabular-nums">
                {formatINR(customDraftTotalPaise)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Meal Category</label>
              <select
                aria-label="Custom meal category"
                value={customMealType}
                onChange={(e) => setCustomMealType(e.target.value as MessMealType)}
                className="cc-input"
              >
                {MESS_MEAL_TYPES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Consumption Date</label>
              <input
                type="date"
                aria-label="Custom meal date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="cc-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Billing Register</label>
              <select
                aria-label="Billing register"
                value={customBillingScope}
                onChange={(e) => setCustomBillingScope(e.target.value as 'mess' | 'outside')}
                className="cc-input"
              >
                <option value="mess">Hostel Mess Register</option>
                <option value="outside">Outside Food (Personal Only)</option>
              </select>
            </div>
          </div>

          {/* Add food item row */}
          <div className="p-3.5 rounded-xl bg-surface border border-hairline space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[11px] text-muted mb-1">Food Item Name</label>
                <input
                  type="text"
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  placeholder="e.g. Paratha, Tea, Egg Roll, Maggi"
                  className="cc-input"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-muted mb-1">Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={customItemPrice}
                  onChange={(e) => setCustomItemPrice(e.target.value)}
                  placeholder="e.g. 30"
                  className="cc-input tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-muted mb-1">Qty</label>
                <input
                  type="number"
                  min="1"
                  value={customItemQty}
                  onChange={(e) => setCustomItemQty(Math.max(1, Number(e.target.value)))}
                  className="cc-input tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddCustomLine}
                  className="cc-btn-secondary w-full text-xs flex items-center justify-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5 text-accent" />
                  <span>Add Item</span>
                </button>
              </div>
            </div>

            {customItems.length > 0 && (
              <div className="divide-y divide-hairline border-t border-hairline pt-2">
                {customItems.map((it, idx) => (
                  <div key={`${it.name}-${idx}`} className="py-1.5 flex items-center justify-between text-xs">
                    <span className="text-ink font-medium">
                      {it.name} × {it.quantity}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span className="tabular-nums font-semibold text-ink">
                        {formatINR(multiplyPaise(it.price_paise, it.quantity))}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomItems((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove item"
                        className="text-muted hover:text-red-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={customPaymentMethod}
              onChange={(e) => setCustomPaymentMethod(e.target.value as PaymentMethod)}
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
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="Optional notes"
              className="cc-input sm:col-span-2"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-muted">
              {customBillingScope === 'outside'
                ? 'Saved under Outside Food (personal expense) — excluded from Hostel Mess billing register.'
                : 'Saved to Hostel Mess billing register & counts as meal consumed.'}
            </p>
            <button type="submit" disabled={saving || customDraftTotalPaise <= 0} className="cc-btn-primary shrink-0">
              {saving ? 'Saving...' : `Record Meal · ${formatINR(customDraftTotalPaise)}`}
            </button>
          </div>
        </form>
      ) : (
      /* Meal Cards + Confirmation Panel */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {messItems.map((item) => {
            const isSelected = item.id === selectedItem?.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectMeal(item)}
                className={`p-4 rounded-2xl border text-left transition-all flex items-start justify-between gap-3 ${
                  isSelected
                    ? 'bg-accent/12 border-accent shadow-card'
                    : 'bg-card border-hairline hover:border-accent/40'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <span className="inline-block text-[10px] font-semibold tracking-wider px-2 py-0.5 rounded-md bg-surface border border-hairline text-muted">
                    {GROUP_BADGE[item.category_group] ?? item.category_group}
                  </span>
                  <h4 className="text-sm font-semibold text-ink">{item.name}</h4>
                  <p className="text-base font-display font-bold text-accent tabular-nums">
                    {formatINR(item.current_price_paise ?? 0)}
                  </p>
                </div>
                {isSelected && (
                  <div className="h-6 w-6 rounded-full bg-accent text-accent-foreground flex items-center justify-center shrink-0">
                    <Check className="h-3.5 w-3.5" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Meal Purchase Form */}
        <form onSubmit={handleRecordPurchase} className="lg:col-span-5 cc-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted font-semibold">Selected Meal</p>
              <h4 className="text-base font-display font-bold text-ink mt-0.5">
                {selectedItem?.name ?? 'Select a meal'}
              </h4>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted">Total Amount</p>
              <p className="text-2xl font-display font-bold text-accent tabular-nums">{formatINR(totalPaise)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Price per meal (₹)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="cc-input font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Quantity</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 rounded-xl bg-surface border border-hairline text-ink hover:border-accent/50"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="flex-1 text-center font-semibold text-sm tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="p-2.5 rounded-xl bg-surface border border-hairline text-ink hover:border-accent/50"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="cc-input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Meal Time</label>
              <select
                value={mealTime}
                onChange={(e) => setMealTime(e.target.value as MealTime)}
                className="cc-input"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="evening_snacks">Evening Snacks</option>
                <option value="dinner">Dinner</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Notes (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Extra curry"
                className="cc-input"
              />
            </div>
          </div>

          <button type="submit" disabled={saving || !selectedItem} className="cc-btn-primary w-full">
            {saving ? 'Recording Meal...' : `Record Mess Purchase · ${formatINR(totalPaise)}`}
          </button>
        </form>
      </div>
      )}

      {/* Hostel Mess Billing Register & Fines Summary */}
      {messBillingSummary && (
        <section className="cc-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-hairline">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Hostel Mess Billing Register ({messBillingSummary.monthKey})
              </h4>
              <p className="text-[11px] text-muted mt-0.5">
                Includes meal expenditures & missed-meal fines. Outside food is tracked separately as personal spend.
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted">Total Mess Bill</p>
              <p className="text-xl font-display font-bold text-accent tabular-nums">
                {formatINR(messBillingSummary.totalMessBillPaise)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="p-3 rounded-xl bg-surface border border-hairline">
              <p className="text-[10px] text-muted">Breakfast</p>
              <p className="text-sm font-bold text-ink tabular-nums mt-0.5">
                {formatINR(messBillingSummary.breakfastPaise)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-hairline">
              <p className="text-[10px] text-muted">Lunch</p>
              <p className="text-sm font-bold text-ink tabular-nums mt-0.5">
                {formatINR(messBillingSummary.lunchPaise)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-hairline">
              <p className="text-[10px] text-muted">Evening Snacks</p>
              <p className="text-sm font-bold text-ink tabular-nums mt-0.5">
                {formatINR(messBillingSummary.eveningSnacksPaise)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-hairline">
              <p className="text-[10px] text-muted">Dinner</p>
              <p className="text-sm font-bold text-ink tabular-nums mt-0.5">
                {formatINR(messBillingSummary.dinnerPaise)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-hairline">
              <p className="text-[10px] text-muted">Missed-Meal Fines</p>
              <p className={`text-sm font-bold tabular-nums mt-0.5 ${messBillingSummary.totalFinesPaise > 0 ? 'text-red-400' : 'text-ink'}`}>
                {formatINR(messBillingSummary.totalFinesPaise)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-hairline">
              <p className="text-[10px] text-muted">Cancelled / Leave</p>
              <p className="text-xs font-semibold text-accent mt-1">
                {messBillingSummary.cancellationsCount} cancelled · {messBillingSummary.leaveExemptMealsCount} exempt
              </p>
            </div>
          </div>

          {finesHistory.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-hairline">
              <p className="text-[11px] font-semibold text-red-400">Automatic Missed-Meal Fines</p>
              <div className="divide-y divide-hairline rounded-xl border border-hairline overflow-hidden">
                {finesHistory.map((f) => (
                  <div key={f.id} className="px-3.5 py-2 flex items-center justify-between text-xs bg-surface/50">
                    <div>
                      <span className="font-semibold text-ink capitalize">
                        {f.meal_type.replace('_', ' ')} ({f.meal_date})
                      </span>
                      <span className="text-muted ml-2">{f.reason}</span>
                    </div>
                    <span className="font-bold text-red-400 tabular-nums">{formatINR(f.amount_paise)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Mess Purchase History */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Mess Purchase History</h4>
        {messHistory.length === 0 ? (
          <EmptyState
            icon={<Utensils className="h-5 w-5" />}
            title="No mess meals logged yet"
            description="Select a meal card above to record your first hostel mess purchase."
          />
        ) : (
          <div className="cc-card divide-y divide-hairline overflow-hidden">
            {messHistory.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {p.item_name_snapshot}{' '}
                    <span className="text-xs font-normal text-muted">× {p.quantity}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {new Date(p.purchased_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} ·{' '}
                    <span className="capitalize">{p.meal_time}</span> · Unit snapshot:{' '}
                    {formatINR(p.unit_price_paise_snapshot)}
                    {p.notes ? ` · ${p.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-sm font-bold text-ink tabular-nums">{formatINR(p.total_paise)}</span>
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    aria-label="Edit mess purchase"
                    className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingPurchase(p)}
                    aria-label="Delete mess purchase"
                    className="p-1.5 rounded-lg text-muted hover:text-red-400 hover:bg-surface"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Configure Menu Prices Modal */}
      <Modal
        open={priceConfigOpen}
        onClose={() => setPriceConfigOpen(false)}
        title="Configure Hostel Mess Prices"
        subtitle="Updating prices only affects future meals. Past purchases retain their original price snapshot."
      >
        <div className="space-y-3">
          {messItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface border border-hairline">
              <div>
                <p className="text-xs font-semibold text-ink">{item.name}</p>
                <p className="text-[11px] text-muted">{item.category_group}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted">₹</span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={configDrafts[item.id] ?? ''}
                  onChange={(e) => setConfigDrafts((d) => ({ ...d, [item.id]: e.target.value }))}
                  className="cc-input w-24 text-right tabular-nums"
                />
              </div>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPriceConfigOpen(false)} className="cc-btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleSaveMenuPrices} className="cc-btn-primary">
              Save Menu Prices
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Mess Purchase Modal */}
      <Modal
        open={Boolean(editingPurchase)}
        onClose={() => setEditingPurchase(null)}
        title={`Edit ${editingPurchase?.item_name_snapshot ?? 'Meal'}`}
      >
        <form onSubmit={handleUpdatePurchase} className="space-y-3.5">
          {editingPurchase?.is_custom ? (
            <div className="space-y-2.5">
              {editCustomItems.map((it, idx) => (
                <div key={`${it.name}-${idx}`} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={it.name}
                    onChange={(e) =>
                      setEditCustomItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                      )
                    }
                    className="cc-input flex-1"
                  />
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={paiseToInputString(it.price_paise)}
                    onChange={(e) =>
                      setEditCustomItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, price_paise: rupeesToPaise(e.target.value) } : row
                        )
                      )
                    }
                    className="cc-input w-24 tabular-nums"
                  />
                  <input
                    type="number"
                    min="1"
                    value={it.quantity}
                    onChange={(e) =>
                      setEditCustomItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, quantity: Math.max(1, Number(e.target.value)) } : row
                        )
                      )
                    }
                    className="cc-input w-16 tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setEditCustomItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-muted hover:text-red-400 p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={editNewItemName}
                  onChange={(e) => setEditNewItemName(e.target.value)}
                  placeholder="Add item name"
                  className="cc-input flex-1"
                />
                <input
                  type="number"
                  value={editNewItemPrice}
                  onChange={(e) => setEditNewItemPrice(e.target.value)}
                  placeholder="₹"
                  className="cc-input w-20 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    const p = rupeesToPaise(editNewItemPrice);
                    if (!editNewItemName.trim() || p <= 0) return;
                    setEditCustomItems((prev) => [...prev, { name: editNewItemName.trim(), price_paise: p, quantity: 1 }]);
                    setEditNewItemName('');
                    setEditNewItemPrice('');
                  }}
                  className="cc-btn-secondary text-xs"
                >
                  Add
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Unit Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="cc-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={editQty}
                  onChange={(e) => setEditQty(Math.max(1, Number(e.target.value)))}
                  className="cc-input tabular-nums"
                />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="cc-input" />
            <select
              value={editMealTime}
              onChange={(e) => setEditMealTime(e.target.value as MealTime)}
              className="cc-input"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="evening_snacks">Evening Snacks</option>
              <option value="dinner">Dinner</option>
              <option value="other">Other</option>
            </select>
          </div>
          <input
            type="text"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Notes"
            className="cc-input"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingPurchase(null)} className="cc-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="cc-btn-primary">
              Update Purchase
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingPurchase)}
        title="Delete Mess Purchase"
        message={`Delete ${deletingPurchase?.item_name_snapshot} (${
          deletingPurchase ? formatINR(deletingPurchase.total_paise) : ''
        })?`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (!user || !deletingPurchase) return;
          await backend.deleteMessPurchase(user.id, deletingPurchase.id);
          setDeletingPurchase(null);
          await refreshWorkspace();
          notify('Mess purchase deleted.', 'info');
        }}
        onCancel={() => setDeletingPurchase(null)}
      />
    </div>
  );
}
