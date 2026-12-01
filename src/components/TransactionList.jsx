import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Car,
  Check,
  Coffee,
  Gamepad2,
  Pencil,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../db/database.js';
import { calculateTimeCost, formatIDR, toLocalDateKey } from '../utils/budgetEngine.js';
import { CATEGORIES } from '../utils/smartParser.js';

const CATEGORY_META = {
  'Makan & Minum': {
    Icon: Coffee,
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  Transportasi: {
    Icon: Car,
    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  Belanja: {
    Icon: ShoppingBag,
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  Hiburan: {
    Icon: Gamepad2,
    badge: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
  },
  Pemasukan: {
    Icon: ArrowDownLeft,
    badge: 'bg-safe/15 text-emerald-700 dark:text-safe',
  },
  Transfer: {
    Icon: ArrowLeftRight,
    badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  },
  Lainnya: {
    Icon: Tag,
    badge: 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-off-white/80',
  },
};

function getDateGroupLabel(txKey, todayKey, yesterdayKey) {
  if (txKey === todayKey) return 'Hari Ini';
  if (txKey === yesterdayKey) return 'Kemarin';
  return 'Sebelumnya';
}

function formatTimeLabel(isoString, todayKey) {
  const txKey = toLocalDateKey(isoString);
  const date = new Date(isoString);
  const timeStr = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (txKey === todayKey) return timeStr;

  const dateStr = date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
  return `${dateStr} • ${timeStr}`;
}

export default function TransactionList({
  transactions,
  hourlyRate,
  wallets = [],
  isPrivacyMode = false,
  onDeleteWithUndo,
}) {
  const walletNameMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w.name])),
    [wallets],
  );
  const displayMoney = (val) => (isPrivacyMode ? 'Rp ••••••' : formatIDR(val));
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('Lainnya');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');

  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
  );

  const filterCategories = ['Semua', ...CATEGORIES, 'Pemasukan'];

  const groupedTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = transactions.filter((tx) => {
      const cat = tx.category || 'Lainnya';
      const matchesCat = selectedCategory === 'Semua' || cat === selectedCategory;
      const matchesQuery =
        !q ||
        tx.title.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    const groups = new Map([
      ['Hari Ini', []],
      ['Kemarin', []],
      ['Sebelumnya', []],
    ]);

    for (const tx of filtered) {
      const label = getDateGroupLabel(
        toLocalDateKey(tx.createdAt),
        todayKey,
        yesterdayKey,
      );
      groups.get(label).push(tx);
    }

    return Array.from(groups.entries()).filter(([, items]) => items.length > 0);
  }, [transactions, searchQuery, selectedCategory, todayKey, yesterdayKey]);

  function startEdit(tx) {
    setEditingId(tx.id);
    setEditTitle(tx.title);
    setEditAmount(String(tx.amount));
    setEditCategory(tx.category || 'Lainnya');
  }

  async function saveEdit(id) {
    const numericAmount = Number(String(editAmount).replace(/\D/g, ''));
    if (!editTitle.trim() || !numericAmount || numericAmount <= 0) return;

    await db.transactions.update(id, {
      title: editTitle.trim(),
      amount: numericAmount,
      category: editCategory,
    });
    setEditingId(null);
  }

  async function handleDelete(tx) {
    await db.transactions.delete(tx.id);
    onDeleteWithUndo?.(tx);
  }

  if (!transactions.length) {
    return (
      <section className="rounded-3xl border border-dashed border-slate-300 bg-white/60 p-6 text-center space-y-1 dark:border-white/15 dark:bg-white/5">
        <p className="text-sm font-medium text-slate-800 dark:text-off-white/80">
          Belum ada transaksi di siklus ini
        </p>
        <p className="text-xs text-slate-500 dark:text-off-white/50">
          Ketuk tombol cepat atau ketik di bawah, misalnya{' '}
          <span className="font-semibold text-emerald-600 dark:text-safe">&quot;Kopi susu 22rb&quot;</span>.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-off-white/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari transaksi atau kategori..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-safe dark:border-white/10 dark:bg-white/5 dark:text-off-white dark:placeholder:text-off-white/40"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {filterCategories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-safe text-slate-dark font-semibold'
                    : 'bg-slate-200/80 text-slate-600 hover:bg-slate-300/80 dark:bg-white/10 dark:text-off-white/70 dark:hover:bg-white/15'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {groupedTransactions.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-off-white/50">
          Tidak ada transaksi yang cocok dengan filter.
        </p>
      ) : (
        <div className="space-y-4">
          {groupedTransactions.map(([groupLabel, items]) => (
            <div key={groupLabel} className="space-y-2">
              <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-off-white/50">
                {groupLabel} ({items.length})
              </h2>

              <ul className="space-y-2">
                {items.map((tx) => {
                  const isEditing = editingId === tx.id;
                  const isIncome = tx.type === 'income';
                  const isTransfer = tx.type === 'transfer';
                  const meta = CATEGORY_META[tx.category] || CATEGORY_META.Lainnya;
                  const CatIcon = meta.Icon;
                  const timeCost = !isIncome && !isTransfer
                    ? calculateTimeCost(tx.amount, hourlyRate)
                    : null;
                  const walletName = tx.walletId ? walletNameMap.get(tx.walletId) : null;

                  if (isEditing) {
                    return (
                      <li
                        key={tx.id}
                        className="rounded-2xl border border-safe/50 bg-white p-3.5 space-y-2.5 shadow-sm dark:bg-slate-900"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="Nama transaksi"
                            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            placeholder="Nominal"
                            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
                          >
                            {[...CATEGORIES, 'Pemasukan'].map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Batal edit"
                              className="rounded-lg bg-slate-200 p-1.5 text-slate-700 hover:bg-slate-300 dark:bg-white/10 dark:text-off-white/75 dark:hover:bg-white/20"
                            >
                              <X className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit(tx.id)}
                              aria-label="Simpan edit"
                              className="rounded-lg bg-safe p-1.5 text-slate-dark hover:brightness-110"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-xs dark:border-white/10 dark:bg-white/5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.badge}`}>
                          <CatIcon className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-off-white">
                            {tx.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-off-white/55">
                            <span>{tx.category}</span>
                            {walletName && !isTransfer && <span>• {walletName}</span>}
                            <span>• {formatTimeLabel(tx.createdAt, todayKey)}</span>
                            {timeCost && <span>• {timeCost.formatted}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            isIncome
                              ? 'text-emerald-600 dark:text-safe'
                              : isTransfer
                                ? 'text-cyan-600 dark:text-cyan-400'
                                : 'text-slate-900 dark:text-off-white'
                          }`}
                        >
                          {isIncome ? '+' : ''}
                          {displayMoney(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEdit(tx)}
                          aria-label={`Edit ${tx.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-off-white/50 dark:hover:bg-white/10 dark:hover:text-off-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(tx)}
                          aria-label={`Hapus ${tx.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-overbudget/15 hover:text-overbudget dark:text-off-white/50 dark:hover:bg-overbudget/20 dark:hover:text-overbudget"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
