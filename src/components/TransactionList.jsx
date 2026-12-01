import { useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { db } from '../db/database.js';
import { calculateTimeCost, formatIDR, toLocalDateKey } from '../utils/budgetEngine.js';
import { CATEGORIES } from '../utils/smartParser.js';

function formatTimeLabel(isoString, todayKey) {
  const txKey = toLocalDateKey(isoString);
  const date = new Date(isoString);
  const timeStr = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (txKey === todayKey) return `Hari ini • ${timeStr}`;

  const dateStr = date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
  return `${dateStr} • ${timeStr}`;
}

export default function TransactionList({ transactions, hourlyRate }) {
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('Lainnya');

  const todayKey = toLocalDateKey(new Date());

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

  async function handleDelete(id) {
    await db.transactions.delete(id);
  }

  if (!transactions.length) {
    return (
      <section className="rounded-3xl border border-dashed border-white/15 bg-white/5 p-6 text-center space-y-1">
        <p className="text-sm font-medium text-off-white/80">Belum ada transaksi di siklus ini</p>
        <p className="text-xs text-off-white/50">
          Ketik di kolom bawah, misalnya <span className="text-safe">&quot;Kopi susu 22rb&quot;</span>.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-off-white/55">
          Riwayat Siklus Ini ({transactions.length})
        </h2>
      </div>

      <ul className="space-y-2">
        {transactions.map((tx) => {
          const isEditing = editingId === tx.id;
          const timeCost = calculateTimeCost(tx.amount, hourlyRate);

          if (isEditing) {
            return (
              <li
                key={tx.id}
                className="rounded-2xl border border-safe/40 bg-slate-900 p-3.5 space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Nama transaksi"
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-off-white outline-none focus:border-safe"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    placeholder="Nominal"
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-off-white outline-none focus:border-safe"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="rounded-xl border border-white/15 bg-slate-dark px-2.5 py-1.5 text-xs text-off-white outline-none focus:border-safe"
                  >
                    {CATEGORIES.map((cat) => (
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
                      className="rounded-lg bg-white/10 p-1.5 text-off-white/75 hover:bg-white/20"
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
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
            >
              <div className="min-w-0 space-y-1">
                <p className="truncate text-sm font-medium text-off-white">{tx.title}</p>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-off-white/55">
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-off-white/80">
                    {tx.category}
                  </span>
                  <span>{formatTimeLabel(tx.createdAt, todayKey)}</span>
                  {timeCost && <span>• {timeCost.formatted}</span>}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-semibold text-off-white">
                  {formatIDR(tx.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => startEdit(tx)}
                  aria-label={`Edit ${tx.title}`}
                  className="rounded-lg p-1.5 text-off-white/50 hover:bg-white/10 hover:text-off-white"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(tx.id)}
                  aria-label={`Hapus ${tx.title}`}
                  className="rounded-lg p-1.5 text-off-white/50 hover:bg-overbudget/20 hover:text-overbudget"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

