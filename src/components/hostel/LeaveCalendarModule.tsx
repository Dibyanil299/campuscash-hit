import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Edit3, Plus, XCircle } from 'lucide-react';
import { getDateKey } from '../../lib/analytics';
import { listLeaveExemptMeals } from '../../lib/messRules';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { HostelLeaveRequest } from '../../types/domain';
import { EmptyState, Modal } from '../ui/Primitives';

const STATUS_STYLE: Record<HostelLeaveRequest['status'], string> = {
  pending: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
  approved: 'bg-accent/15 text-accent border-accent/30',
  rejected: 'bg-red-500/15 text-red-400 border-red-500/30',
  cancelled: 'bg-surface text-muted border-hairline',
};

export function LeaveCalendarModule() {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const leaves = workspace?.hostelLeaves ?? [];
  const settings = workspace?.messSettings;

  const [viewMonth, setViewMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [departureDate, setDepartureDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [departureTime, setDepartureTime] = useState('10:00');
  const [returnDate, setReturnDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return getDateKey(d);
  });
  const [returnTime, setReturnTime] = useState('18:00');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit pending leave modal
  const [editing, setEditing] = useState<HostelLeaveRequest | null>(null);
  const [editDepDate, setEditDepDate] = useState('');
  const [editDepTime, setEditDepTime] = useState('');
  const [editRetDate, setEditRetDate] = useState('');
  const [editRetTime, setEditRetTime] = useState('');
  const [editReason, setEditReason] = useState('');

  // Interactive month calendar days
  const calendarDays = useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const startPad = first.getDay();
    const totalDays = new Date(y, m, 0).getDate();
    const cells: { dateKey: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startPad; i++) cells.push({ dateKey: null, dayNum: null });
    for (let d = 1; d <= totalDays; d++) {
      const dk = `${viewMonth}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: dk, dayNum: d });
    }
    return cells;
  }, [viewMonth]);

  const shiftMonth = (delta: number) => {
    const [y, m] = viewMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setViewMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleDayClick = (dateKey: string) => {
    if (!departureDate || (departureDate && returnDate && dateKey < departureDate)) {
      setDepartureDate(dateKey);
      if (returnDate < dateKey) setReturnDate(dateKey);
    } else if (dateKey >= departureDate) {
      setReturnDate(dateKey);
    }
  };

  const leaveStatusForDay = (dateKey: string): HostelLeaveRequest['status'] | null => {
    for (const lv of leaves) {
      if (lv.status === 'cancelled' || lv.status === 'rejected') continue;
      if (dateKey >= lv.departure_date && dateKey <= lv.return_date) {
        if (lv.status === 'approved') return 'approved';
        if (lv.status === 'pending') return 'pending';
      }
    }
    return null;
  };

  const previewExemptMeals = useMemo(() => {
    if (!settings) return [];
    return listLeaveExemptMeals(
      {
        departure_date: departureDate,
        departure_time: departureTime,
        return_date: returnDate,
        return_time: returnTime,
      },
      settings
    );
  }, [departureDate, departureTime, returnDate, returnTime, settings]);

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await backend.submitHostelLeave(user.id, {
        departure_date: departureDate,
        departure_time: departureTime,
        return_date: returnDate,
        return_time: returnTime,
        reason,
      });
      setReason('');
      await refreshWorkspace();
      notify('Leave request submitted for administrator review.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit leave', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (lv: HostelLeaveRequest) => {
    setEditing(lv);
    setEditDepDate(lv.departure_date);
    setEditDepTime(lv.departure_time);
    setEditRetDate(lv.return_date);
    setEditRetTime(lv.return_time);
    setEditReason(lv.reason);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editing) return;
    try {
      await backend.updateHostelLeave(user.id, editing.id, {
        departure_date: editDepDate,
        departure_time: editDepTime,
        return_date: editRetDate,
        return_time: editRetTime,
        reason: editReason,
      });
      setEditing(null);
      await refreshWorkspace();
      notify('Pending leave request updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update leave', 'error');
    }
  };

  const todayKey = getDateKey(new Date());
  const upcomingLeaves = leaves.filter((l) => l.return_date >= todayKey);
  const previousLeaves = leaves.filter((l) => l.return_date < todayKey);

  const renderLeaveCard = (lv: HostelLeaveRequest) => {
    const exemptCount = settings ? listLeaveExemptMeals(lv, settings).length : 0;
    return (
      <div key={lv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-ink">
              {lv.departure_date} ({lv.departure_time}) → {lv.return_date} ({lv.return_time})
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border capitalize ${STATUS_STYLE[lv.status]}`}>
              {lv.status}
            </span>
          </div>
          <p className="text-xs text-muted">
            {exemptCount} scheduled meal{exemptCount === 1 ? '' : 's'} covered
            {lv.reason ? ` · Reason: ${lv.reason}` : ''}
            {lv.admin_note ? ` · Admin note: ${lv.admin_note}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {lv.status === 'pending' && (
            <button
              type="button"
              onClick={() => openEdit(lv)}
              className="cc-btn-secondary py-1.5 px-2.5 text-xs flex items-center gap-1"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          )}
          {(lv.status === 'pending' || lv.status === 'approved') && (
            <button
              type="button"
              onClick={async () => {
                if (!user) return;
                await backend.cancelHostelLeave(user.id, lv.id);
                await refreshWorkspace();
                notify('Leave request cancelled.', 'info');
              }}
              className="cc-btn-secondary py-1.5 px-2.5 text-xs text-red-400 flex items-center gap-1"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-lg sm:text-xl font-bold text-ink">My Leave Calendar</h3>
        <p className="text-xs text-muted">
          Approved leaves automatically exempt eligible meals from missed-meal fines & billing based on actual departure and return times.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Calendar */}
        <div className="lg:col-span-6 cc-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-accent" />
              <span>{viewMonth}</span>
            </h4>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="p-1.5 rounded-lg bg-surface border border-hairline text-muted hover:text-ink"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="p-1.5 rounded-lg bg-surface border border-hairline text-muted hover:text-ink"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateKey) return <div key={`pad-${idx}`} className="h-9" />;
              const inDraftRange = cell.dateKey >= departureDate && cell.dateKey <= returnDate;
              const leaveStatus = leaveStatusForDay(cell.dateKey);
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => handleDayClick(cell.dateKey!)}
                  className={`h-9 rounded-lg text-xs font-medium transition-colors border ${
                    leaveStatus === 'approved'
                      ? 'bg-accent/20 border-accent text-accent'
                      : leaveStatus === 'pending'
                      ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                      : inDraftRange
                      ? 'bg-accent/12 border-accent/50 text-ink'
                      : 'bg-surface/60 border-hairline text-ink hover:border-accent/40'
                  }`}
                >
                  {cell.dayNum}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted pt-1">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded bg-accent/30 border border-accent inline-block" />
              Approved Leave
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded bg-amber-400/20 border border-amber-400/50 inline-block" />
              Pending Leave
            </span>
            <span className="text-[10px]">Tap dates to set departure/return</span>
          </div>
        </div>

        {/* Leave Request Form */}
        <form onSubmit={handleSubmitLeave} className="lg:col-span-6 cc-card p-5 space-y-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Request Hostel Leave</h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Departure Date *</label>
              <input
                type="date"
                required
                aria-label="Departure Date"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="cc-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Departure Time *</label>
              <input
                type="time"
                required
                aria-label="Departure Time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="cc-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Return Date *</label>
              <input
                type="date"
                required
                aria-label="Return Date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="cc-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Return Time *</label>
              <input
                type="time"
                required
                aria-label="Return Time"
                value={returnTime}
                onChange={(e) => setReturnTime(e.target.value)}
                className="cc-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted mb-1">Leave Reason (Optional)</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Going home to Kolkata for weekend"
              className="cc-input"
            />
          </div>

          <div className="p-3 rounded-xl bg-surface border border-hairline text-xs text-muted">
            Schedule-based exemption preview:{' '}
            <strong className="text-accent">{previewExemptMeals.length} meals</strong> exempted if approved.
          </div>

          <button type="submit" disabled={saving} className="cc-btn-primary w-full flex items-center justify-center gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            <span>{saving ? 'Submitting...' : 'Submit Leave Request'}</span>
          </button>
        </form>
      </div>

      {/* Upcoming & Previous Leaves */}
      <div className="space-y-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Upcoming & Active Leaves</h4>
        {upcomingLeaves.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-5 w-5" />}
            title="No upcoming hostel leaves"
            description="Select your departure and return dates above to submit a leave request."
          />
        ) : (
          <div className="cc-card divide-y divide-hairline overflow-hidden">
            {upcomingLeaves.map(renderLeaveCard)}
          </div>
        )}

        {previousLeaves.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Previous Leaves</h4>
            <div className="cc-card divide-y divide-hairline overflow-hidden opacity-85">
              {previousLeaves.map(renderLeaveCard)}
            </div>
          </div>
        )}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Pending Leave Request">
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input type="date" required value={editDepDate} onChange={(e) => setEditDepDate(e.target.value)} className="cc-input" />
            <input type="time" required value={editDepTime} onChange={(e) => setEditDepTime(e.target.value)} className="cc-input" />
            <input type="date" required value={editRetDate} onChange={(e) => setEditRetDate(e.target.value)} className="cc-input" />
            <input type="time" required value={editRetTime} onChange={(e) => setEditRetTime(e.target.value)} className="cc-input" />
          </div>
          <input
            type="text"
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
            placeholder="Reason"
            className="cc-input"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditing(null)} className="cc-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="cc-btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
