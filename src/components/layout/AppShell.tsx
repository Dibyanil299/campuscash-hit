import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CalendarClock,
  Coffee,
  Command,
  Home,
  LayoutList,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Settings,
  Sun,
  Target,
  User,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { BRAND } from '../../lib/constants';
import { resolveMediaUrl } from '../../lib/media';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import { BrandMark } from '../ui/Primitives';

export type NavTab = 'home' | 'transactions' | 'analytics' | 'hostel' | 'profile';
export type QuickActionKind =
  | 'expense'
  | 'income'
  | 'mess'
  | 'snacks'
  | 'split'
  | 'budgets'
  | 'goals'
  | 'recurring'
  | 'leaves'
  | 'tomorrow_cancel'
  | 'admin_ops';

interface AppShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onQuickAction: (action: QuickActionKind) => void;
  onOpenCommandPalette?: () => void;
  children: React.ReactNode;
}

export function AppShell({ activeTab, onTabChange, onQuickAction, onOpenCommandPalette, children }: AppShellProps) {
  const {
    user,
    workspace,
    selectedMonth,
    setSelectedMonth,
    theme,
    setTheme,
    logout,
    unreadNotificationsCount,
    refreshWorkspace,
  } = useApp();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [headerAvatar, setHeaderAvatar] = useState('');

  React.useEffect(() => {
    let active = true;
    if (user?.avatar_url) {
      resolveMediaUrl(user.avatar_url).then((u) => {
        if (active) setHeaderAvatar(u);
      });
    } else {
      setHeaderAvatar('');
    }
    return () => {
      active = false;
    };
  }, [user?.avatar_url]);

  const firstName = user?.full_name.split(' ')[0] ?? 'Student';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'transactions', label: 'Transactions', icon: LayoutList },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'hostel', label: 'Hostel', icon: Building2 },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const handleMarkAllRead = async () => {
    if (!user) return;
    await backend.markAllNotificationsRead(user.id);
    await refreshWorkspace();
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-hairline bg-surface/80 transition-all duration-200 shrink-0 sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-hairline">
          <BrandMark compact={sidebarCollapsed} />
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-card transition-colors"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-accent/15 text-accent border border-accent/25'
                    : 'text-muted hover:text-ink hover:bg-card/70 border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}

          {!sidebarCollapsed && (
            <div className="pt-5 mt-5 border-t border-hairline space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Quick Shortcuts
              </p>
              <button
                type="button"
                onClick={() => onQuickAction('mess')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-muted hover:text-ink hover:bg-card/70"
              >
                <Utensils className="h-3.5 w-3.5 text-accent" />
                <span>Log Hostel Mess</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('snacks')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-muted hover:text-ink hover:bg-card/70"
              >
                <Coffee className="h-3.5 w-3.5 text-accent" />
                <span>Log Evening Snack</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('budgets')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-muted hover:text-ink hover:bg-card/70"
              >
                <Wallet className="h-3.5 w-3.5 text-accent" />
                <span>Budget Limits</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('goals')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-muted hover:text-ink hover:bg-card/70"
              >
                <Target className="h-3.5 w-3.5 text-accent" />
                <span>Savings Goals</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('recurring')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-muted hover:text-ink hover:bg-card/70"
              >
                <CalendarClock className="h-3.5 w-3.5 text-accent" />
                <span>Recurring Bills</span>
              </button>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-hairline space-y-2">
          {!sidebarCollapsed && (
            <div className="px-3 py-2 rounded-xl bg-card border border-hairline">
              <p className="text-[11px] font-semibold text-ink truncate">{user?.full_name}</p>
              <p className="text-[10px] text-muted truncate">
                {user?.department.split('(')[0].trim()} · Sem {user?.current_semester}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-muted hover:text-red-400 hover:bg-card/70 transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 md:pb-8">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="md:hidden">
                <BrandMark compact />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-sm sm:text-base font-semibold text-ink truncate">
                    {greeting}, {firstName}
                  </h1>
                  <span className="hidden sm:inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-md bg-surface border border-hairline text-accent">
                    {BRAND.institution}
                  </span>
                </div>
                <p className="text-[11px] text-muted truncate">
                  {user?.hostel_info || 'HIT Haldia Student'} ·{' '}
                  {backend.mode === 'supabase' ? 'Cloud Synced' : 'Local Sandbox'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  aria-label="Open quick command palette"
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-card border border-hairline text-xs text-muted hover:text-ink transition-colors"
                >
                  <Command className="h-3.5 w-3.5" />
                  <span>Quick</span>
                  <kbd className="text-[10px] px-1 rounded bg-surface border border-hairline">Ctrl+K</kbd>
                </button>
              )}
              {/* Month Picker */}
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-card border border-hairline">
                <Calendar className="h-3.5 w-3.5 text-muted" />
                <input
                  type="month"
                  aria-label="Select month"
                  value={selectedMonth}
                  onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                  className="bg-transparent text-xs font-medium text-ink focus:outline-none"
                />
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-label="Toggle dark or light theme"
                className="p-2 rounded-xl bg-card border border-hairline text-muted hover:text-ink transition-colors"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Open notifications"
                  className="p-2 rounded-xl bg-card border border-hairline text-muted hover:text-ink transition-colors relative"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 cc-card shadow-soft p-4 z-50">
                    <div className="flex items-center justify-between pb-2.5 border-b border-hairline">
                      <span className="text-xs font-semibold text-ink">Notifications</span>
                      <div className="flex items-center gap-2">
                        {unreadNotificationsCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-[11px] font-medium text-accent hover:underline"
                          >
                            Mark all read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-muted hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-hairline mt-1">
                      {workspace?.notifications.length ? (
                        workspace.notifications.slice(0, 10).map((n) => (
                          <div key={n.id} className={`py-2.5 ${n.is_read ? 'opacity-65' : ''}`}>
                            <p className="text-xs font-semibold text-ink">{n.title}</p>
                            <p className="text-[11px] text-muted mt-0.5">{n.message}</p>
                          </div>
                        ))
                      ) : (
                        <p className="py-6 text-center text-xs text-muted">
                          No notifications yet. Budget and balance alerts appear here automatically.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Avatar */}
              <button
                type="button"
                onClick={() => onTabChange('profile')}
                aria-label="Open profile"
                className="h-9 w-9 rounded-xl bg-card border border-hairline overflow-hidden flex items-center justify-center shrink-0 hover:border-accent/50 transition-colors"
              >
                {headerAvatar ? (
                  <img src={headerAvatar} alt={user?.full_name ?? 'Student'} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xs font-bold text-accent">
                    {user?.full_name.slice(0, 2).toUpperCase() ?? 'CC'}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Month Strip */}
          <div className="sm:hidden px-4 pb-2 flex items-center justify-between text-xs text-muted">
            <span className="font-medium text-accent">{BRAND.fullTitle}</span>
            <input
              type="month"
              aria-label="Select month mobile"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="bg-card border border-hairline rounded-lg px-2 py-1 text-[11px] text-ink"
            />
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">{children}</main>
      </div>

      {/* Floating Quick-Add Action Button */}
      <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 flex flex-col items-end gap-2">
        {fabOpen && (
          <div className="cc-card p-2 shadow-soft w-52 space-y-1">
            {(
              [
                { id: 'mess', label: 'Hostel Mess Meal', icon: Utensils },
                { id: 'snacks', label: 'Evening Snack', icon: Coffee },
                { id: 'expense', label: 'General Expense', icon: ArrowUpRight },
                { id: 'income', label: 'Add Income / Pocket', icon: ArrowDownLeft },
                { id: 'split', label: 'Split Roommate Bill', icon: Users },
                { id: 'budgets', label: 'Configure Budgets', icon: PiggyBank },
                { id: 'goals', label: 'Savings Goal', icon: Settings },
                { id: 'recurring', label: 'Recurring Bills', icon: CalendarClock },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    onQuickAction(item.id);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface transition-colors text-left"
                >
                  <Icon className="h-3.5 w-3.5 text-accent" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
        <button
          type="button"
          onClick={() => setFabOpen((o) => !o)}
          aria-label="Quick add financial entry"
          className="h-12 w-12 rounded-2xl bg-accent text-accent-foreground shadow-soft flex items-center justify-center hover:opacity-95 active:scale-95 transition-all"
        >
          <Plus className={`h-5 w-5 transition-transform duration-150 ${fabOpen ? 'rotate-45' : ''}`} />
        </button>
      </div>

      {/* Mobile Bottom Navigation (5 exact tabs: Home, Transactions, Analytics, Hostel, Profile) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-hairline bg-surface/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  active ? 'text-accent' : 'text-muted hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
