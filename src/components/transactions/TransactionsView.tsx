import { useMemo, useState } from 'react';
import { Download, Edit3, Filter, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { exportTransactionsToCSV } from '../../lib/analytics';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../../lib/constants';
import { formatINR, rupeesToPaise, sumPaise } from '../../lib/money';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import type { Transaction } from '../../types/domain';
import { ConfirmDialog, EmptyState } from '../ui/Primitives';
import { TransactionModal } from './TransactionModal';

export function TransactionsView() {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | Transaction['type']>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'amount_desc' | 'amount_asc'>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const filtered = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    const minPaise = minAmount ? rupeesToPaise(minAmount) : null;
    const maxPaise = maxAmount ? rupeesToPaise(maxAmount) : null;

    const list = workspace.transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category_name !== categoryFilter) return false;
      if (paymentFilter !== 'all' && tx.payment_method !== paymentFilter) return false;
      if (dateFrom && tx.occurred_at.slice(0, 10) < dateFrom) return false;
      if (dateTo && tx.occurred_at.slice(0, 10) > dateTo) return false;
      if (minPaise !== null && tx.amount_paise < minPaise) return false;
      if (maxPaise !== null && tx.amount_paise > maxPaise) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category_name} ${tx.notes} ${tx.payment_method}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime();
      if (sortBy === 'oldest') return new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime();
      if (sortBy === 'amount_desc') return b.amount_paise - a.amount_paise;
      return a.amount_paise - b.amount_paise;
    });
  }, [workspace, search, typeFilter, categoryFilter, paymentFilter, dateFrom, dateTo, minAmount, maxAmount, sortBy]);

  const totalFilteredExpenses = sumPaise(filtered.filter((t) => t.type === 'expense').map((t) => t.amount_paise));
  const totalFilteredIncome = sumPaise(filtered.filter((t) => t.type === 'income').map((t) => t.amount_paise));

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campuscash-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${filtered.length} transactions to CSV.`);
  };

  const confirmDelete = async () => {
    if (!user || !deletingTx) return;
    await backend.deleteTransaction(user.id, deletingTx.id);
    setDeletingTx(null);
    await refreshWorkspace();
    notify('Transaction deleted.', 'info');
  };

  const uniqueCategories = Array.from(new Set(EXPENSE_CATEGORIES.map((c) => c.name)));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Transaction History</h2>
          <p className="text-xs text-muted">
            Unified ledger across general expenses, hostel mess, snacks, essentials, income & settlements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExportCSV} className="cc-btn-secondary text-xs flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="cc-btn-primary text-xs flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Search & Controls */}
      <div className="cc-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, category, notes..."
              className="cc-input pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="cc-input w-auto"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="amount_desc">Highest amount</option>
              <option value="amount_asc">Lowest amount</option>
            </select>
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              className={`cc-btn-secondary flex items-center gap-1.5 text-xs ${filtersOpen ? 'border-accent text-accent' : ''}`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-3 border-t border-hairline">
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)} className="cc-input">
              <option value="all">All Types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
              <option value="transfer">Transfers</option>
              <option value="settlement">Settlements</option>
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="cc-input">
              <option value="all">All Categories</option>
              {uniqueCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className="cc-input">
              <option value="all">All Methods</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
            <input type="date" aria-label="From date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="cc-input" />
            <input type="date" aria-label="To date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="cc-input" />
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Min ₹"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="cc-input"
              />
              <input
                type="number"
                placeholder="Max ₹"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                className="cc-input"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pt-1">
          <span>
            Showing <strong className="text-ink">{filtered.length}</strong> records
          </span>
          <div className="flex items-center gap-4 tabular-nums">
            <span>
              Expenses: <strong className="text-ink">{formatINR(totalFilteredExpenses)}</strong>
            </span>
            <span>
              Income: <strong className="text-accent">{formatINR(totalFilteredIncome)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Ledger List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-5 w-5" />}
          title="No matching transactions"
          description="Try clearing your filters or record a new expense, mess meal, or income entry."
        />
      ) : (
        <div className="cc-card divide-y divide-hairline overflow-hidden">
          {filtered.map((tx) => {
            const d = new Date(tx.occurred_at);
            const dateStr = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            return (
              <div key={tx.id} className="p-4 flex items-center justify-between gap-3 hover:bg-surface/40 transition-colors">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-ink truncate">{tx.description}</p>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-surface border border-hairline text-muted">
                      {tx.category_name}
                    </span>
                    {tx.source_module !== 'general' && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-accent/10 text-accent uppercase">
                        {tx.source_module}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    {dateStr} · {timeStr} · {tx.payment_method}
                    {tx.notes ? ` · ${tx.notes}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      tx.type === 'income' ? 'text-accent' : tx.type === 'transfer' ? 'text-muted' : 'text-ink'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatINR(tx.amount_paise)}
                  </span>

                  {tx.source_module === 'general' && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(tx);
                        setModalOpen(true);
                      }}
                      aria-label="Edit transaction"
                      className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeletingTx(tx)}
                    aria-label="Delete transaction"
                    className="p-1.5 rounded-lg text-muted hover:text-red-400 hover:bg-surface transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TransactionModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editingTx} />
      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete Transaction"
        message={`Are you sure you want to delete "${deletingTx?.description}" (${
          deletingTx ? formatINR(deletingTx.amount_paise) : ''
        })? Linked mess/snack/hostel records will also be removed.`}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
}
