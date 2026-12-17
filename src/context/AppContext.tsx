import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { computeDashboardSummary, computeHostelAnalytics, generateSmartInsights, getMonthKey } from '../lib/analytics';
import { computeMessBillingSummary } from '../lib/messRules';
import { formatINR } from '../lib/money';
import { backend, type UserWorkspaceData } from '../services/backend';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import type {
  AppNotification,
  StudentProfile,
  ThemePreference,
} from '../types/domain';
import type { ToastMessage } from '../components/ui/Primitives';

interface AppContextValue {
  user: StudentProfile | null;
  workspace: UserWorkspaceData | null;
  loading: boolean;
  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  setUserAndLoad: (profile: StudentProfile | null) => Promise<void>;
  logout: () => Promise<void>;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  dashboardSummary: ReturnType<typeof computeDashboardSummary> | null;
  hostelAnalytics: ReturnType<typeof computeHostelAnalytics> | null;
  messBillingSummary: ReturnType<typeof computeMessBillingSummary> | null;
  smartInsights: ReturnType<typeof generateSmartInsights>;
  unreadNotificationsCount: number;
  evaluateAndTriggerAlerts: (ws: UserWorkspaceData) => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StudentProfile | null>(null);
  const [workspace, setWorkspace] = useState<UserWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthKey());
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem('campuscash_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const applyThemeDom = useCallback((nextTheme: ThemePreference) => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(nextTheme);
    localStorage.setItem('campuscash_theme', nextTheme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', nextTheme === 'dark' ? '#101512' : '#F6F8F6');
    }
  }, []);

  useEffect(() => {
    applyThemeDom(theme);
  }, [theme, applyThemeDom]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const evaluateAndTriggerAlerts = useCallback(async (ws: UserWorkspaceData) => {
    const prefs = ws.profile.notification_preferences;
    const mk = getMonthKey();
    const summary = computeDashboardSummary(ws.profile, ws.transactions, ws.incomeRecords, ws.budgets, mk);
    const existingKeys = new Set(ws.notifications.map((n) => `${n.type}::${n.title}`));

    const maybePush = async (type: AppNotification['type'], title: string, message: string) => {
      if (existingKeys.has(`${type}::${title}`)) return;
      await backend.pushNotification(ws.profile.id, { type, title, message });
      existingKeys.add(`${type}::${title}`);
    };

    if (
      prefs.low_balance &&
      ws.transactions.length > 0 &&
      summary.availableBalancePaise <= prefs.low_balance_threshold_paise
    ) {
      await maybePush(
        'low_balance',
        `Low balance alert (${mk})`,
        `Available balance is ${formatINR(summary.availableBalancePaise)}, below your ${formatINR(prefs.low_balance_threshold_paise)} threshold.`
      );
    }

    if (prefs.budget_limit && summary.allocatedBudgetPaise > 0 && summary.budgetUtilizedPct >= 90) {
      await maybePush(
        'budget_limit',
        `Budget ${summary.budgetUtilizedPct}% utilized (${mk})`,
        `You have spent ${formatINR(summary.totalMonthlyExpensesPaise)} of your ${formatINR(summary.allocatedBudgetPaise)} monthly budget.`
      );
    }

    if (prefs.savings_milestone) {
      for (const g of ws.savingsGoals) {
        if (g.target_amount_paise > 0 && g.current_amount_paise >= g.target_amount_paise) {
          await maybePush(
            'savings_milestone',
            `Goal reached: ${g.name}`,
            `You reached your ${formatINR(g.target_amount_paise)} target for ${g.name}.`
          );
        }
      }
    }
  }, []);

  const loadForUser = useCallback(
    async (profile: StudentProfile | null) => {
      if (!profile) {
        setUser(null);
        setWorkspace(null);
        return;
      }
      await backend.evaluateMissedMealFines(profile.id).catch(() => undefined);
      const ws = await backend.loadWorkspace(profile.id);
      setUser(ws.profile);
      setWorkspace(ws);
      setThemeState(ws.profile.theme_preference ?? 'dark');
    },
    []
  );

  const refreshWorkspace = useCallback(async () => {
    if (!user) return;
    await backend.evaluateMissedMealFines(user.id).catch(() => undefined);
    const ws = await backend.loadWorkspace(user.id);
    await evaluateAndTriggerAlerts(ws);
    const updated = await backend.loadWorkspace(user.id);
    setUser(updated.profile);
    setWorkspace(updated);
  }, [user, evaluateAndTriggerAlerts]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const current = await backend.getCurrentUser();
        if (active && current) {
          await loadForUser(current);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadForUser]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel(`campuscash-live-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shared_expenses' }, () => {
        refreshWorkspace().catch(() => undefined);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements' }, () => {
        refreshWorkspace().catch(() => undefined);
      })
      .subscribe();
    return () => {
      supabase?.removeChannel(channel);
    };
  }, [user, refreshWorkspace]);

  const setTheme = useCallback(
    async (nextTheme: ThemePreference) => {
      setThemeState(nextTheme);
      applyThemeDom(nextTheme);
      if (user) {
        const updated = await backend.updateProfile(user.id, { theme_preference: nextTheme });
        setUser(updated);
        setWorkspace((prev) => (prev ? { ...prev, profile: updated } : prev));
      }
    },
    [user, applyThemeDom]
  );

  const logout = useCallback(async () => {
    await backend.logout();
    setUser(null);
    setWorkspace(null);
    notify('Signed out safely.', 'info');
  }, [notify]);

  const dashboardSummary = useMemo(() => {
    if (!workspace) return null;
    return computeDashboardSummary(
      workspace.profile,
      workspace.transactions,
      workspace.incomeRecords,
      workspace.budgets,
      selectedMonth
    );
  }, [workspace, selectedMonth]);

  const hostelAnalytics = useMemo(() => {
    if (!workspace) return null;
    return computeHostelAnalytics(
      workspace.messPurchases,
      workspace.snackPurchases,
      workspace.hostelExpenses,
      selectedMonth
    );
  }, [workspace, selectedMonth]);

  const messBillingSummary = useMemo(() => {
    if (!workspace) return null;
    return computeMessBillingSummary(
      workspace.messPurchases,
      workspace.missedMealFines,
      workspace.mealCancellations,
      workspace.hostelLeaves,
      workspace.messSettings,
      selectedMonth
    );
  }, [workspace, selectedMonth]);

  const smartInsights = useMemo(() => {
    if (!workspace || !dashboardSummary || !hostelAnalytics) return [];
    return generateSmartInsights(
      dashboardSummary,
      hostelAnalytics,
      workspace.transactions,
      workspace.messPurchases,
      selectedMonth
    );
  }, [workspace, dashboardSummary, hostelAnalytics, selectedMonth]);

  const unreadNotificationsCount = useMemo(
    () => workspace?.notifications.filter((n) => !n.is_read).length ?? 0,
    [workspace]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        workspace,
        loading,
        selectedMonth,
        setSelectedMonth,
        theme,
        setTheme,
        refreshWorkspace,
        setUserAndLoad: loadForUser,
        logout,
        toasts,
        notify,
        dismissToast,
        dashboardSummary,
        hostelAnalytics,
        messBillingSummary,
        smartInsights,
        unreadNotificationsCount,
        evaluateAndTriggerAlerts,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
