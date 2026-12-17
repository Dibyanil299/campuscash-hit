import React, { useEffect, useState } from 'react';
import { CalendarClock, Download, LogOut, Moon, Shield, Sun, Trash2, Upload, User } from 'lucide-react';
import { ACADEMIC_YEARS, BRAND, HIT_DEPARTMENTS } from '../../lib/constants';
import { exportTransactionsToCSV } from '../../lib/analytics';
import { resolveMediaUrl, uploadPrivateMedia } from '../../lib/media';
import { formatINR, paiseToInputString, rupeesToPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { QuickActionKind } from '../layout/AppShell';
import { ConfirmDialog } from '../ui/Primitives';

export function ProfileView({ onQuickAction }: { onQuickAction: (action: QuickActionKind) => void }) {
  const { user, workspace, theme, setTheme, refreshWorkspace, logout, notify } = useApp();

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [department, setDepartment] = useState(user?.department ?? HIT_DEPARTMENTS[0]);
  const [academicYear, setAcademicYear] = useState(user?.academic_year ?? ACADEMIC_YEARS[0]);
  const [semester, setSemester] = useState(user?.current_semester ?? 1);
  const [hostelInfo, setHostelInfo] = useState(user?.hostel_info ?? '');
  const [pocketMoney, setPocketMoney] = useState(
    user ? paiseToInputString(user.monthly_pocket_money_paise) : '0'
  );
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [resolvedAvatar, setResolvedAvatar] = useState('');

  useEffect(() => {
    let active = true;
    if (user?.avatar_url) {
      resolveMediaUrl(user.avatar_url).then((url) => {
        if (active) setResolvedAvatar(url);
      });
    } else {
      setResolvedAvatar('');
    }
    return () => {
      active = false;
    };
  }, [user?.avatar_url]);

  if (!user || !workspace) return null;

  const maskedRoll =
    user.privacy_settings.mask_student_roll && user.student_id_roll.length > 4
      ? `${user.student_id_roll.slice(0, 3)}•••${user.student_id_roll.slice(-2)}`
      : user.student_id_roll;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backend.updateProfile(user.id, {
        full_name: fullName.trim(),
        department,
        academic_year: academicYear,
        current_semester: semester,
        hostel_info: hostelInfo.trim(),
        monthly_pocket_money_paise: rupeesToPaise(pocketMoney || '0'),
      });
      await refreshWorkspace();
      notify('HIT student profile updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      notify('Profile photo must be under 4 MB.', 'error');
      return;
    }
    try {
      const storedUrl = await uploadPrivateMedia('avatars', user.id, file);
      await backend.updateProfile(user.id, { avatar_url: storedUrl });
      await refreshWorkspace();
      notify('Profile photo updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Photo upload failed', 'error');
    }
  };

  const toggleNotifPref = async (key: 'low_balance' | 'budget_limit' | 'high_spending' | 'recurring_due' | 'savings_milestone') => {
    await backend.updateProfile(user.id, {
      notification_preferences: {
        ...user.notification_preferences,
        [key]: !user.notification_preferences[key],
      },
    });
    await refreshWorkspace();
  };

  const togglePrivacy = async (key: 'hide_balances_on_home' | 'mask_student_roll') => {
    await backend.updateProfile(user.id, {
      privacy_settings: {
        ...user.privacy_settings,
        [key]: !user.privacy_settings[key],
      },
    });
    await refreshWorkspace();
  };

  const handleExportAllData = () => {
    const csv = exportTransactionsToCSV(workspace.transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campuscash-hit-haldia-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported full transaction CSV.');
  };

  const handleDeleteAccount = async () => {
    await backend.deleteAccount(user.id);
    setDeleteOpen(false);
    await logout();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Profile & Settings</h2>
          <p className="text-xs text-muted">{BRAND.fullTitle} · {BRAND.collegeName}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onQuickAction('recurring')} className="cc-btn-secondary text-xs flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-accent" />
            <span>Recurring Bills</span>
          </button>
          <button type="button" onClick={() => onQuickAction('budgets')} className="cc-btn-secondary text-xs">
            Budget Settings
          </button>
          <button type="button" onClick={logout} className="cc-btn-secondary text-xs flex items-center gap-1.5">
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Student Identity Card */}
      <div className="cc-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-surface border border-hairline overflow-hidden flex items-center justify-center shrink-0">
            {resolvedAvatar ? (
              <img src={resolvedAvatar} alt={user.full_name} className="h-full w-full object-cover" />
            ) : (
              <User className="h-7 w-7 text-muted" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-base font-bold text-ink">{user.full_name}</h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-accent/15 text-accent">
                {user.institutional_verified ? 'Verified HIT Email' : 'HIT Haldia Student'}
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5">{user.email}</p>
            <p className="text-xs text-muted">
              Roll No: <strong className="text-ink font-mono">{maskedRoll}</strong> · Monthly Pocket Money:{' '}
              <strong className="text-accent tabular-nums">{formatINR(user.monthly_pocket_money_paise)}</strong>
            </p>
          </div>
        </div>
        <label className="cc-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="h-3.5 w-3.5" />
          <span>Update Photo</span>
          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
        </label>
      </div>

      {/* Edit Student Information */}
      <form onSubmit={handleSaveProfile} className="cc-card p-5 space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">HIT Student Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Full Name</label>
            <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="cc-input" />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Department</label>
            <select value={department} onChange={(e) => setDepartment(e.target.value)} className="cc-input">
              {HIT_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Academic Year</label>
            <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="cc-input">
              {ACADEMIC_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Current Semester</label>
            <select value={semester} onChange={(e) => setSemester(Number(e.target.value))} className="cc-input">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Hostel Details</label>
            <input
              type="text"
              value={hostelInfo}
              onChange={(e) => setHostelInfo(e.target.value)}
              placeholder="e.g. Block B · Room 204"
              className="cc-input"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Monthly Pocket Money (₹)</label>
            <input
              type="number"
              min="0"
              value={pocketMoney}
              onChange={(e) => setPocketMoney(e.target.value)}
              className="cc-input tabular-nums"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="cc-btn-primary text-xs">
            {saving ? 'Saving...' : 'Save Student Profile'}
          </button>
        </div>
      </form>

      {/* Theme, Notifications, Privacy */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="cc-card p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Appearance & Privacy</h3>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-ink">Color Theme</p>
              <p className="text-[11px] text-muted">Switch between Dark and Light fintech surfaces</p>
            </div>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="cc-btn-secondary text-xs flex items-center gap-1.5"
            >
              {theme === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              <span className="capitalize">{theme}</span>
            </button>
          </div>

          <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-hairline">
            <div>
              <p className="text-xs font-semibold text-ink">Hide Balances on Home</p>
              <p className="text-[11px] text-muted">Mask ₹ amounts when checking around friends</p>
            </div>
            <input
              type="checkbox"
              checked={user.privacy_settings.hide_balances_on_home}
              onChange={() => togglePrivacy('hide_balances_on_home')}
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-hairline">
            <div>
              <p className="text-xs font-semibold text-ink">Mask Roll Number</p>
              <p className="text-[11px] text-muted">Partially hide student roll number on screen</p>
            </div>
            <input
              type="checkbox"
              checked={user.privacy_settings.mask_student_roll}
              onChange={() => togglePrivacy('mask_student_roll')}
            />
          </label>
        </div>

        <div className="cc-card p-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Notification Preferences</h3>
          {(
            [
              ['low_balance', 'Low balance alerts'],
              ['budget_limit', 'Budget limit warnings (90%+)'],
              ['high_spending', 'High spending alerts'],
              ['recurring_due', 'Upcoming recurring reminders'],
              ['savings_milestone', 'Savings goal milestones'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between text-xs cursor-pointer py-1">
              <span className="text-ink">{label}</span>
              <input
                type="checkbox"
                checked={user.notification_preferences[key]}
                onChange={() => toggleNotifPref(key)}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Data Export & Account Deletion */}
      <div className="cc-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Shield className="h-4 w-4 text-accent mt-0.5 shrink-0" />
          <div>
            <p className="text-xs font-semibold text-ink">Data Ownership & Export</p>
            <p className="text-[11px] text-muted">{BRAND.disclaimer}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={handleExportAllData} className="cc-btn-secondary text-xs flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="px-3 py-2 rounded-xl text-xs font-semibold border border-red-500/30 text-red-400 hover:bg-red-500/10 flex items-center gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Account</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete CAMPUSCASH Account"
        message="This permanently removes your HIT student profile, transactions, mess history, snacks, budgets, and goals. This cannot be undone."
        confirmLabel="Delete Permanently"
        danger
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
