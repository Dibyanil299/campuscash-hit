import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="h-9 w-9 rounded-xl bg-surface border border-hairline flex items-center justify-center shrink-0 shadow-card">
        <svg viewBox="0 0 36 36" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M11 12.5C11 10.015 13.015 8 15.5 8H24.5C25.88 8 27 9.12 27 10.5C27 11.88 25.88 13 24.5 13H16.5C15.95 13 15.5 13.45 15.5 14V22C15.5 22.55 15.95 23 16.5 23H24.5C25.88 23 27 24.12 27 25.5C27 26.88 25.88 28 24.5 28H15.5C13.015 28 11 25.985 11 23.5V12.5Z"
            fill="var(--accent)"
          />
          <rect x="18" y="16" width="10" height="4" rx="2" fill="var(--text-main)" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-display font-bold tracking-tight text-sm text-ink">CAMPUSCASH</span>
            <span className="text-[10px] font-semibold tracking-wider px-1.5 py-0.5 rounded-md bg-accent/15 text-accent border border-accent/25">
              HIT HALDIA
            </span>
          </div>
          <p className="text-[11px] text-muted truncate">Your Campus. Your Money. Your Control.</p>
        </div>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} bg-card border border-hairline rounded-t-2xl sm:rounded-2xl shadow-soft max-h-[92vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-hairline">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
              danger ? 'bg-red-500/15 text-red-400' : 'bg-accent/15 text-accent'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="text-sm text-muted leading-relaxed">{message}</p>
        </div>
        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onCancel} className="cc-btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={
              danger
                ? 'px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-500 transition-colors'
                : 'cc-btn-primary'
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function ToastStack({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-20 sm:bottom-5 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-card border border-hairline shadow-soft text-sm text-ink"
        >
          {t.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-accent shrink-0" />}
          {t.tone === 'error' && <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />}
          {t.tone === 'info' && <Info className="h-4 w-4 text-accent shrink-0" />}
          <span className="flex-1 text-xs sm:text-sm">{t.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="text-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="cc-card p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="h-11 w-11 rounded-2xl bg-surface border border-hairline flex items-center justify-center text-accent">
        {icon}
      </div>
      <div className="space-y-1 max-w-sm">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <p className="text-xs text-muted leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="cc-card h-28 bg-surface/60" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="cc-card h-64 lg:col-span-2 bg-surface/60" />
        <div className="cc-card h-64 bg-surface/60" />
      </div>
    </div>
  );
}
