import { useEffect, useState } from 'react';
import { CalendarX2, Check, Clock, Lock } from 'lucide-react';
import {
  canModifyCancellationForDate,
  getCancellationDeadlineForDate,
  getTomorrowDateKey,
  isMealServiceRunning,
  MESS_MEAL_TYPES,
} from '../../lib/messRules';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { MessMealType } from '../../types/domain';
import { Modal } from '../ui/Primitives';

export function getTomorrowPromptStorageKey(userId: string): string {
  return `campuscash_tomorrow_prompt_${userId}`;
}

export function TomorrowCancellationModal({
  open,
  onClose,
  onDecisionDone,
  nowOverride,
}: {
  open: boolean;
  onClose: () => void;
  onDecisionDone?: () => void;
  nowOverride?: Date;
}) {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const [selected, setSelected] = useState<MessMealType[]>([]);
  const [saving, setSaving] = useState(false);

  const now = nowOverride ?? new Date();
  const tomorrowKey = getTomorrowDateKey(now);
  const settings = workspace?.messSettings;
  const canModify = settings ? canModifyCancellationForDate(tomorrowKey, settings, now) : true;
  const deadlineDt = settings ? getCancellationDeadlineForDate(tomorrowKey, settings) : null;

  useEffect(() => {
    if (!open || !workspace) return;
    const activeForTomorrow = workspace.mealCancellations
      .filter((c) => c.meal_date === tomorrowKey && c.status === 'active')
      .map((c) => c.meal_type);
    setSelected(activeForTomorrow);
  }, [open, workspace, tomorrowKey]);

  const toggleMeal = (meal: MessMealType) => {
    if (!canModify) return;
    setSelected((prev) => (prev.includes(meal) ? prev.filter((m) => m !== meal) : [...prev, meal]));
  };

  const markPromptHandled = () => {
    if (user) {
      localStorage.setItem(getTomorrowPromptStorageKey(user.id), tomorrowKey);
    }
    onDecisionDone?.();
  };

  const handleConfirm = async () => {
    if (!user || !canModify) return;
    setSaving(true);
    try {
      await backend.saveMealCancellationsForDate(user.id, tomorrowKey, selected);
      markPromptHandled();
      await refreshWorkspace();
      notify(
        selected.length > 0
          ? `Saved ${selected.length} meal cancellation${selected.length > 1 ? 's' : ''} for ${tomorrowKey}.`
          : `Updated tomorrow's meal register (${tomorrowKey}) — no meals cancelled.`
      );
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save cancellations', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = () => {
    markPromptHandled();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleSkip}
      title="Would you like to cancel any meals for tomorrow?"
      subtitle={`Meal Register for ${tomorrowKey}${
        deadlineDt
          ? ` · Modify before ${deadlineDt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} today`
          : ''
      }`}
    >
      <div className="space-y-4">
        {!canModify && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-400">
            <Lock className="h-4 w-4 shrink-0" />
            <span>The cancellation deadline for {tomorrowKey} has passed. Selections are locked.</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MESS_MEAL_TYPES.map((meal) => {
            const isChecked = selected.includes(meal.id);
            const running = settings ? isMealServiceRunning(meal.id, settings) : true;
            return (
              <button
                key={meal.id}
                type="button"
                disabled={!canModify}
                onClick={() => toggleMeal(meal.id)}
                aria-pressed={isChecked}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                  isChecked
                    ? 'bg-accent/15 border-accent text-ink'
                    : 'bg-surface border-hairline text-ink hover:border-accent/40'
                } ${!canModify ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <div>
                  <p className="text-sm font-semibold">{meal.label}</p>
                  <p className="text-[11px] text-muted">
                    {!running ? 'Permanently cancelled at HIT' : isChecked ? 'Cancelled (No fine)' : 'Active'}
                  </p>
                </div>
                <div
                  className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                    isChecked ? 'bg-accent border-accent text-accent-foreground' : 'border-hairline bg-card'
                  }`}
                >
                  {isChecked && <Check className="h-3.5 w-3.5" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-muted pt-1">
          <span className="inline-flex items-center gap-1">
            <CalendarX2 className="h-3.5 w-3.5 text-accent" />
            <span>Cancelled meals are exempt from missed-meal fines.</span>
          </span>
          {settings && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              <span>Deadline: {settings.cancellation_deadline_time}</span>
            </span>
          )}
        </div>

        <div className="flex justify-end gap-2.5 pt-2 border-t border-hairline">
          <button type="button" onClick={handleSkip} className="cc-btn-secondary">
            Skip for Now
          </button>
          <button type="button" disabled={saving || !canModify} onClick={handleConfirm} className="cc-btn-primary">
            {saving ? 'Saving...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
