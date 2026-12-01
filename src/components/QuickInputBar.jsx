import { useMemo, useState } from 'react';
import { ArrowUp, Clock, Sparkles } from 'lucide-react';
import { db } from '../db/database.js';
import { calculateTimeCost, formatIDR } from '../utils/budgetEngine.js';
import { CATEGORIES, parseTransactionInput } from '../utils/smartParser.js';

const STARTER_PRESETS = [
  { label: 'Kopi 22rb', rawText: 'Kopi 22rb', title: 'Kopi', amount: 22000, category: 'Makan & Minum' },
  { label: 'Makan 25rb', rawText: 'Makan 25rb', title: 'Makan', amount: 25000, category: 'Makan & Minum' },
  { label: 'Parkir 5rb', rawText: 'Parkir 5rb', title: 'Parkir', amount: 5000, category: 'Transportasi' },
];

export default function QuickInputBar({ hourlyRate, transactions = [] }) {
  const [text, setText] = useState('');
  const [manualCategory, setManualCategory] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const parsed = parseTransactionInput(text);
  const activeCategory = parsed.type === 'income'
    ? 'Pemasukan'
    : manualCategory || parsed.category;
  const timeCost = parsed.type === 'expense'
    ? calculateTimeCost(parsed.amount, hourlyRate)
    : null;

  const quickPresets = useMemo(() => {
    const expenses = transactions.filter((t) => !t.type || t.type === 'expense');
    if (expenses.length === 0) return STARTER_PRESETS;

    const counts = new Map();
    for (const tx of expenses) {
      const key = `${tx.title.toLowerCase()}|${tx.amount}`;
      const prev = counts.get(key) || {
        label: `${tx.title} ${Math.round(tx.amount / 1000)}rb`,
        rawText: tx.rawText || `${tx.title} ${tx.amount}`,
        title: tx.title,
        amount: tx.amount,
        category: tx.category || 'Lainnya',
        count: 0,
      };
      prev.count += 1;
      counts.set(key, prev);
    }

    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [transactions]);

  function handleTextChange(value) {
    setText(value);
    if (!value.trim()) {
      setManualCategory(null);
    }
  }

  async function saveTransaction(payload) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await db.transactions.add({
        ...payload,
        createdAt: new Date().toISOString(),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!parsed.isValid || submitting) return;

    await saveTransaction({
      rawText: parsed.rawText,
      title: parsed.title,
      amount: parsed.amount,
      category: activeCategory,
      type: parsed.type,
    });
    setText('');
    setManualCategory(null);
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-white/10 dark:bg-slate-dark/95">
      <div className="mx-auto max-w-md px-4 py-3 space-y-2.5">
        {text.trim().length === 0 ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-safe" />
            {quickPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={submitting}
                onClick={() =>
                  saveTransaction({
                    rawText: preset.rawText,
                    title: preset.title,
                    amount: preset.amount,
                    category: preset.category,
                    type: 'expense',
                  })
                }
                className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:border-safe hover:text-emerald-700 dark:border-white/10 dark:bg-white/5 dark:text-off-white/80 dark:hover:border-safe dark:hover:text-safe"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-slate-900/95">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-800 dark:text-off-white">
                {parsed.isValid ? parsed.title : 'Ketik nominal, misal "22rb" atau "+500rb bonus"'}
              </span>
              {parsed.isValid && (
                <span className="shrink-0 font-bold text-emerald-600 dark:text-safe">
                  {parsed.type === 'income' ? '+' : ''}
                  {formatIDR(parsed.amount)}
                </span>
              )}
            </div>

            {parsed.isValid && parsed.type === 'income' && (
              <span className="inline-block rounded-full bg-safe/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-safe">
                Pemasukan Tambahan (menambah dana bebas)
              </span>
            )}

            {parsed.isValid && timeCost && (
              <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-off-white/60">
                <Clock className="h-3 w-3 text-warning" />
                <span>
                  {formatIDR(parsed.amount)} = {timeCost.formatted} kerjamu
                </span>
              </p>
            )}

            {parsed.type === 'expense' && (
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((category) => {
                  const selected = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setManualCategory(category)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        selected
                          ? 'bg-safe text-slate-dark'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-white/10 dark:text-off-white/75 dark:hover:bg-white/15'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder='Catat: "Kopi 22rb" atau "+500rb bonus"'
            className="flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white dark:placeholder:text-off-white/40"
          />
          <button
            type="submit"
            disabled={!parsed.isValid || submitting}
            aria-label="Simpan transaksi"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-safe text-slate-dark transition hover:brightness-110 disabled:opacity-35"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
