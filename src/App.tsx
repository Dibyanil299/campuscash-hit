import { lazy, Suspense, useEffect, useState } from 'react';
import { AuthScreen } from './components/auth/AuthScreen';
import { DashboardView } from './components/dashboard/DashboardView';
import { BudgetsModal, GoalsModal, IncomeModal } from './components/finance/BudgetsAndIncomeModals';
import { RecurringExpensesModal } from './components/finance/RecurringExpensesModal';
import type { HostelSubTab } from './components/hostel/HostelModeView';
import { AppShell, type NavTab, type QuickActionKind } from './components/layout/AppShell';
import { CommandPalette } from './components/layout/CommandPalette';
import { ProfileView } from './components/profile/ProfileView';
import { TransactionModal } from './components/transactions/TransactionModal';
import { TransactionsView } from './components/transactions/TransactionsView';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { DashboardSkeleton, ToastStack } from './components/ui/Primitives';
import { AppProvider, useApp } from './context/AppContext';

const AnalyticsView = lazy(() =>
  import('./components/analytics/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const HostelModeView = lazy(() =>
  import('./components/hostel/HostelModeView').then((m) => ({ default: m.HostelModeView }))
);

function CampusCashRouter() {
  const { user, loading, toasts, dismissToast } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [hostelSubTab, setHostelSubTab] = useState<HostelSubTab>('mess');
  const [hostelKey, setHostelKey] = useState(0);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [budgetsModalOpen, setBudgetsModalOpen] = useState(false);
  const [goalsModalOpen, setGoalsModalOpen] = useState(false);
  const [recurringModalOpen, setRecurringModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleQuickAction = (action: QuickActionKind) => {
    if (action === 'expense') {
      setTxModalOpen(true);
    } else if (action === 'income') {
      setIncomeModalOpen(true);
    } else if (action === 'budgets') {
      setBudgetsModalOpen(true);
    } else if (action === 'goals') {
      setGoalsModalOpen(true);
    } else if (action === 'recurring') {
      setRecurringModalOpen(true);
    } else if (action === 'mess' || action === 'snacks' || action === 'split' || action === 'leaves' || action === 'admin_ops') {
      setHostelSubTab(
        action === 'split'
          ? 'splitter'
          : action === 'admin_ops'
          ? 'admin'
          : action
      );
      setHostelKey((k) => k + 1);
      setActiveTab('hostel');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas p-6 max-w-6xl mx-auto">
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <>
      {!user ? (
        <AuthScreen />
      ) : (
        <AppShell
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onQuickAction={handleQuickAction}
          onOpenCommandPalette={() => setPaletteOpen(true)}
        >
          <Suspense fallback={<DashboardSkeleton />}>
            {activeTab === 'home' && (
              <DashboardView onNavigate={setActiveTab} onQuickAction={handleQuickAction} />
            )}
            {activeTab === 'transactions' && <TransactionsView />}
            {activeTab === 'analytics' && (
              <AnalyticsView
                onOpenHostelAnalytics={() => {
                  setHostelSubTab('analytics');
                  setHostelKey((k) => k + 1);
                  setActiveTab('hostel');
                }}
              />
            )}
            {activeTab === 'hostel' && <HostelModeView key={hostelKey} initialSubTab={hostelSubTab} />}
            {activeTab === 'profile' && <ProfileView onQuickAction={handleQuickAction} />}
          </Suspense>

          <TransactionModal open={txModalOpen} onClose={() => setTxModalOpen(false)} />
          <IncomeModal open={incomeModalOpen} onClose={() => setIncomeModalOpen(false)} />
          <BudgetsModal open={budgetsModalOpen} onClose={() => setBudgetsModalOpen(false)} />
          <GoalsModal open={goalsModalOpen} onClose={() => setGoalsModalOpen(false)} />
          <RecurringExpensesModal open={recurringModalOpen} onClose={() => setRecurringModalOpen(false)} />
          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            onNavigate={setActiveTab}
            onQuickAction={handleQuickAction}
          />
        </AppShell>
      )}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <CampusCashRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
