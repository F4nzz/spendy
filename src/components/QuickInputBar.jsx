import { useState } from 'react';
import { ArrowUp, Clock } from 'lucide-react';
import { db } from '../db/database.js';
import { calculateTimeCost, formatIDR } from '../utils/budgetEngine.js';
import { CATEGORIES, parseTransactionInput } from '../utils/smartParser.js';

export default function QuickInputBar({ hourlyRate }) {
  const [text, setText] = useState('');
  const [manualCategory, setManualCategory] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const parsed = parseTransactionInput(text);
  const activeCategory = manualCategory || parsed.category;
  const timeCost = calculateTimeCost(parsed.amount, hourlyRate);

  function handleTextChange(value) {
    setText(value);
    if (!value.trim()) {
      setManualCategory(null);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!parsed.isValid || submitting) return;

    setSubmitting(true);
    try {
      await db.transactions.add({
        rawText: parsed.rawText,
        title: parsed.title,
        amount: parsed.amount,
        category: activeCategory,
        type: 'expense',
        createdAt: new Date().toISOString(),
      });
      setText('');
      setManualCategory(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-slate-dark/95 backdrop-blur-md">
      <div className="mx-auto max-w-md px-4 py-3 space-y-2.5">
        {text.trim().length > 0 && (
          <div className="space-y-2 rounded-2xl border border-white/10 bg-slate-900/95 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-off-white">
                {parsed.isValid ? parsed.title : 'Ketik nominal, misal "22rb" atau "30k"'}
              </span>
              {parsed.isValid && (
                <span className="shrink-0 font-bold text-safe">
                  {formatIDR(parsed.amount)}
                </span>
              )}
            </div>

            {parsed.isValid && timeCost && (
              <p className="flex items-center gap-1 text-[11px] text-off-white/60">
                <Clock className="h-3 w-3 text-warning" />
                <span>
                  {formatIDR(parsed.amount)} = {timeCost.formatted} kerjamu
                </span>
              </p>
            )}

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
                        : 'bg-white/10 text-off-white/75 hover:bg-white/15'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder='Catat cepat: "Kopi susu 22rb"'
            className="flex-1 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-off-white placeholder:text-off-white/40 outline-none focus:border-safe"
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

