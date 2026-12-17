import { useState } from 'react';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { MealOperationalStatus } from '../../types/domain';
import { EmptyState } from '../ui/Primitives';

export function AdminMessModule() {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const settings = workspace?.messSettings;
  const adminLeaves = workspace?.adminLeaves ?? [];
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  if (!user || user.role !== 'admin' || !settings) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Administrator Access Required"
        description="Sign in with a HIT Mess Administrator account to manage meal service status and leave approvals."
      />
    );
  }

  const updateStatus = async (
    field: 'breakfast_status' | 'evening_snacks_status',
    value: MealOperationalStatus
  ) => {
    setSavingSettings(true);
    try {
      await backend.updateMessOperationalSettings(user.id, { [field]: value });
      await refreshWorkspace();
      notify(
        `${field === 'breakfast_status' ? 'Breakfast' : 'Evening Snacks'} set to ${
          value === 'running' ? 'Running' : 'Permanently Cancelled'
        }.`
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveDeadlines = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setSavingSettings(true);
    try {
      await backend.updateMessOperationalSettings(user.id, {
        breakfast_deadline_time: String(fd.get('breakfast_deadline_time') || settings.breakfast_deadline_time),
        lunch_deadline_time: String(fd.get('lunch_deadline_time') || settings.lunch_deadline_time),
        evening_snacks_deadline_time: String(
          fd.get('evening_snacks_deadline_time') || settings.evening_snacks_deadline_time
        ),
        dinner_deadline_time: String(fd.get('dinner_deadline_time') || settings.dinner_deadline_time),
        cancellation_deadline_time: String(fd.get('cancellation_deadline_time') || settings.cancellation_deadline_time),
      });
      await refreshWorkspace();
      notify('Meal reporting & cancellation deadlines updated.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-accent">
          HIT Mess Administrator Controls
        </span>
        <h3 className="font-display text-lg sm:text-xl font-bold text-ink">
          Mess Operational Status & Leave Approvals
        </h3>
      </div>

      {/* Exact Two Operational Status Questions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="cc-card p-5 space-y-3">
          <p className="text-sm font-semibold text-ink">
            1. Is breakfast at HIT currently running or permanently cancelled?
          </p>
          <p className="text-xs text-muted">
            Setting Permanently Cancelled automatically disables breakfast missed-meal fines.
          </p>
          <div className="flex gap-2">
            {(
              [
                { val: 'running', label: 'Running' },
                { val: 'permanently_cancelled', label: 'Permanently Cancelled' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={savingSettings}
                onClick={() => updateStatus('breakfast_status', opt.val)}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                  settings.breakfast_status === opt.val
                    ? 'bg-accent text-accent-foreground border-accent'
                    : 'bg-surface border-hairline text-ink hover:border-accent/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="cc-card p-5 space-y-3">
          <p className="text-sm font-semibold text-ink">
            2. Are evening snacks at HIT currently running or permanently cancelled?
          </p>
          <p className="text-xs text-muted">
            Setting Permanently Cancelled automatically disables evening snacks missed-meal fines.
          </p>
          <div className="flex gap-2">
            {(
              [
                { val: 'running', label: 'Running' },
                { val: 'permanently_cancelled', label: 'Permanently Cancelled' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={savingSettings}
                onClick={() => updateStatus('evening_snacks_status', opt.val)}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                  settings.evening_snacks_status === opt.val
                    ? 'bg-accent text-accent-foreground border-accent'
                    : 'bg-surface border-hairline text-ink hover:border-accent/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Meal Deadlines */}
      <form onSubmit={handleSaveDeadlines} className="cc-card p-5 space-y-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Reporting & Cancellation Deadlines
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] text-muted mb-1">Breakfast Deadline</label>
            <input type="time" name="breakfast_deadline_time" defaultValue={settings.breakfast_deadline_time} className="cc-input" />
          </div>
          <div>
            <label className="block text-[11px] text-muted mb-1">Lunch Deadline</label>
            <input type="time" name="lunch_deadline_time" defaultValue={settings.lunch_deadline_time} className="cc-input" />
          </div>
          <div>
            <label className="block text-[11px] text-muted mb-1">Snacks Deadline</label>
            <input
              type="time"
              name="evening_snacks_deadline_time"
              defaultValue={settings.evening_snacks_deadline_time}
              className="cc-input"
            />
          </div>
          <div>
            <label className="block text-[11px] text-muted mb-1">Dinner Deadline</label>
            <input type="time" name="dinner_deadline_time" defaultValue={settings.dinner_deadline_time} className="cc-input" />
          </div>
          <div>
            <label className="block text-[11px] text-muted mb-1">Cancel Deadline (Prev Day)</label>
            <input
              type="time"
              name="cancellation_deadline_time"
              defaultValue={settings.cancellation_deadline_time}
              className="cc-input"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={savingSettings} className="cc-btn-secondary text-xs">
            Save Deadlines
          </button>
        </div>
      </form>

      {/* Leave Requests Approval Queue */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Student Leave Requests ({adminLeaves.length})
        </h4>
        {adminLeaves.length === 0 ? (
          <div className="cc-card p-6 text-center text-xs text-muted">No student leave requests yet.</div>
        ) : (
          <div className="cc-card divide-y divide-hairline overflow-hidden">
            {adminLeaves.map((lv) => (
              <div key={lv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">
                    {lv.student_name} <span className="text-xs font-mono text-muted">({lv.student_roll})</span> ·{' '}
                    <span className="capitalize text-accent">{lv.status}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {lv.departure_date} {lv.departure_time} → {lv.return_date} {lv.return_time}
                    {lv.reason ? ` · ${lv.reason}` : ''}
                  </p>
                </div>
                {lv.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={adminNotes[lv.id] ?? ''}
                      onChange={(e) => setAdminNotes((n) => ({ ...n, [lv.id]: e.target.value }))}
                      placeholder="Optional note"
                      className="cc-input py-1.5 text-xs w-36"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await backend.reviewHostelLeave(user.id, lv.id, 'approved', adminNotes[lv.id] ?? '');
                        await refreshWorkspace();
                        notify(`Approved leave for ${lv.student_name}.`);
                      }}
                      className="cc-btn-primary py-1.5 px-3 text-xs flex items-center gap-1"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await backend.reviewHostelLeave(user.id, lv.id, 'rejected', adminNotes[lv.id] ?? '');
                        await refreshWorkspace();
                        notify(`Rejected leave for ${lv.student_name}.`, 'info');
                      }}
                      className="cc-btn-secondary py-1.5 px-3 text-xs text-red-400 flex items-center gap-1"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
