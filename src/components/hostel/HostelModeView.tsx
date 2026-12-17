import { useState } from 'react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Calendar, Coffee, Package, ShieldCheck, Users, Utensils } from 'lucide-react';
import { formatINR } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { AdminMessModule } from './AdminMessModule';
import { LaundryEssentialsModule } from './LaundryEssentialsModule';
import { LeaveCalendarModule } from './LeaveCalendarModule';
import { MessTrackerModule } from './MessTrackerModule';
import { RoommateSplitterModule } from './RoommateSplitterModule';
import { SnacksTrackerModule } from './SnacksTrackerModule';
import { TomorrowCancellationModal } from './TomorrowCancellationModal';

export type HostelSubTab = 'mess' | 'snacks' | 'essentials' | 'splitter' | 'analytics' | 'leaves' | 'admin';

const CHART_COLORS = ['#78E6A3', '#49B87A', '#2D8A5A', '#5FA8D3', '#E9B949', '#D97757', '#A78BFA'];

function HostelAnalyticsModule() {
  const { hostelAnalytics, selectedMonth } = useApp();
  if (!hostelAnalytics) return null;

  const metricTiles = [
    { label: 'Veg Thali', amount: hostelAnalytics.vegThaliPaise, count: hostelAnalytics.vegThaliCount },
    { label: 'Egg Thali', amount: hostelAnalytics.eggThaliPaise, count: hostelAnalytics.eggThaliCount },
    { label: 'Normal Fish Thali', amount: hostelAnalytics.normalFishPaise, count: hostelAnalytics.normalFishCount },
    { label: 'Special Fish Thali', amount: hostelAnalytics.specialFishPaise, count: hostelAnalytics.specialFishCount },
    { label: 'Chicken Thali ₹70', amount: hostelAnalytics.chicken70Paise, count: hostelAnalytics.chicken70Count },
    { label: 'Chicken Thali ₹90', amount: hostelAnalytics.chicken90Paise, count: hostelAnalytics.chicken90Count },
    { label: 'Biryani', amount: hostelAnalytics.biryaniPaise, count: hostelAnalytics.biryaniCount },
    { label: 'Fried Rice', amount: hostelAnalytics.friedRicePaise, count: hostelAnalytics.friedRiceCount },
    { label: 'Evening Snacks', amount: hostelAnalytics.totalSnackPaise, count: null },
    { label: 'Laundry & Ironing', amount: hostelAnalytics.totalLaundryPaise, count: null },
    { label: 'Hostel Essentials', amount: hostelAnalytics.totalEssentialsPaise, count: null },
  ];

  const pieData = [
    { name: 'Hostel Mess', value: Math.round(hostelAnalytics.totalMessPaise / 100) },
    { name: 'Evening Snacks', value: Math.round(hostelAnalytics.totalSnackPaise / 100) },
    { name: 'Laundry', value: Math.round(hostelAnalytics.totalLaundryPaise / 100) },
    { name: 'Essentials', value: Math.round(hostelAnalytics.totalEssentialsPaise / 100) },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-lg sm:text-xl font-bold text-ink">Hostel Financial Analytics ({selectedMonth})</h3>
        <p className="text-xs text-muted">
          Itemized mess, evening snacks, combined food, laundry & essentials telemetry.
        </p>
      </div>

      {/* Headline Hostel KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Combined Food (Mess + Snacks)</p>
          <p className="text-xl font-display font-bold text-accent tabular-nums mt-1">
            {formatINR(hostelAnalytics.combinedFoodPaise)}
          </p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Total Fish Expenditure</p>
          <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
            {formatINR(hostelAnalytics.totalFishPaise)}
          </p>
          <p className="text-[11px] text-muted mt-0.5 tabular-nums">
            Normal {formatINR(hostelAnalytics.normalFishPaise)} · Special {formatINR(hostelAnalytics.specialFishPaise)}
          </p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Total Chicken Expenditure</p>
          <p className="text-xl font-display font-bold text-ink tabular-nums mt-1">
            {formatINR(hostelAnalytics.totalChickenPaise)}
          </p>
          <p className="text-[11px] text-muted mt-0.5 tabular-nums">
            ₹70: {formatINR(hostelAnalytics.chicken70Paise)} · ₹90: {formatINR(hostelAnalytics.chicken90Paise)}
          </p>
        </div>
        <div className="cc-card p-4">
          <p className="text-[11px] text-muted">Daily Hostel Averages</p>
          <p className="text-sm font-semibold text-ink tabular-nums mt-1">
            Mess: {formatINR(hostelAnalytics.avgDailyMessPaise)}/day
          </p>
          <p className="text-xs text-muted tabular-nums">
            Snacks: {formatINR(hostelAnalytics.avgDailySnackPaise)}/day
          </p>
        </div>
      </div>

      {/* Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="cc-card p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-muted">Most Frequently Purchased Meal</p>
            <p className="text-sm font-bold text-ink mt-0.5">
              {hostelAnalytics.mostFrequentMeal
                ? `${hostelAnalytics.mostFrequentMeal.name} (${hostelAnalytics.mostFrequentMeal.count}×)`
                : 'No mess meals yet'}
            </p>
          </div>
          <Utensils className="h-5 w-5 text-accent" />
        </div>
        <div className="cc-card p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-muted">Highest Spend Meal Category</p>
            <p className="text-sm font-bold text-ink mt-0.5">
              {hostelAnalytics.mostExpensiveMealCategory
                ? `${hostelAnalytics.mostExpensiveMealCategory.name} (${formatINR(
                    hostelAnalytics.mostExpensiveMealCategory.amountPaise
                  )})`
                : 'No mess meals yet'}
            </p>
          </div>
          <BarChart3 className="h-5 w-5 text-accent" />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="cc-card p-5 lg:col-span-7 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Mess Spend by Meal Variant (₹)</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hostelAnalytics.mealBreakdownSeries} margin={{ top: 8, right: 8, left: 0, bottom: 20 }}>
                <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip
                  formatter={(value: number) => [`₹${value}`, 'Spent']}
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: '12px',
                    color: 'var(--text-main)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="amountRupees" radius={[6, 6, 0, 0]}>
                  {hostelAnalytics.mealBreakdownSeries.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cc-card p-5 lg:col-span-5 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Hostel Cost Mix (₹)</h4>
          {pieData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-muted">
              Record mess, snacks, or essentials to view breakdown.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3}>
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [`₹${value}`, 'Amount']}
                    contentStyle={{
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: '12px',
                      color: 'var(--text-main)',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Exact 10-Tile Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {metricTiles.map((t) => (
          <div key={t.label} className="cc-card p-3.5">
            <p className="text-[11px] text-muted truncate">{t.label}</p>
            <p className="text-base font-display font-bold text-ink tabular-nums mt-1">{formatINR(t.amount)}</p>
            {t.count !== null && <p className="text-[10px] text-muted mt-0.5">{t.count} meals</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function HostelModeView({
  initialSubTab = 'mess',
}: {
  initialSubTab?: HostelSubTab;
}) {
  const { user } = useApp();
  const [subTab, setSubTab] = useState<HostelSubTab>(initialSubTab);
  const [tomorrowModalOpen, setTomorrowModalOpen] = useState(false);

  const tabs: { id: HostelSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'mess', label: 'Mess Tracker', icon: Utensils },
    { id: 'snacks', label: 'Evening Snacks', icon: Coffee },
    { id: 'essentials', label: 'Laundry & Essentials', icon: Package },
    { id: 'splitter', label: 'Roommate Splitter', icon: Users },
    { id: 'leaves', label: 'My Leave Calendar', icon: Calendar },
    { id: 'analytics', label: 'Hostel Analytics', icon: BarChart3 },
    ...(user?.role === 'admin' ? [{ id: 'admin' as const, label: 'Admin Mess Ops', icon: ShieldCheck }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-accent">
            CAMPUSCASH Core Module
          </span>
          <h2 className="font-display text-2xl font-bold text-ink">HIT Hostel Mode</h2>
        </div>
      </div>

      {/* 5-Module Sub Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
                active
                  ? 'bg-accent text-accent-foreground border-accent'
                  : 'bg-card border-hairline text-muted hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'mess' && <MessTrackerModule onOpenTomorrowCancel={() => setTomorrowModalOpen(true)} />}
      {subTab === 'snacks' && <SnacksTrackerModule />}
      {subTab === 'essentials' && <LaundryEssentialsModule />}
      {subTab === 'splitter' && <RoommateSplitterModule />}
      {subTab === 'leaves' && <LeaveCalendarModule />}
      {subTab === 'analytics' && <HostelAnalyticsModule />}
      {subTab === 'admin' && <AdminMessModule />}

      <TomorrowCancellationModal open={tomorrowModalOpen} onClose={() => setTomorrowModalOpen(false)} />
    </div>
  );
}
