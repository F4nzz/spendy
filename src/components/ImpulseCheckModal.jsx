import { useState } from 'react';
import { Clock, Calculator, X } from 'lucide-react';
import { formatIDR, simulateImpulsePurchase } from '../utils/budgetEngine.js';
import { parseTransactionInput } from '../utils/smartParser.js';

const VERDICT_STYLE = {
  safe: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-safe/35 dark:bg-safe/15 dark:text-safe',
  warning: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-warning/35 dark:bg-warning/15 dark:text-warning',
  danger: 'border-red-300 bg-red-50 text-red-800 dark:border-overbudget/35 dark:bg-overbudget/15 dark:text-overbudget',
};

export default function ImpulseCheckModal({
  settings,
  transactions,
  totalWalletBalance = null,
  onClose,
}) {
  const [input, setInput] = useState('');
  const parsed = parseTransactionInput(input);
  const sim = parsed.amount > 0
    ? simulateImpulsePurchase(
        settings,
        transactions,
        parsed.amount,
        new Date(),
        totalWalletBalance,
      )
    : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 dark:border-white/10 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-safe" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-off-white">
              Simulator &quot;Bisa Beli Nggak?&quot;
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-off-white/65">
          Cek dulu dampaknya ke jatah harianmu sebelum checkout atau belanja impulsif.
        </p>

        <input
          type="text"
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Contoh: "Sepatu 350rb" atau "500k"'
          className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
        />

        {sim && (
          <div className="space-y-3">
            <div className={`rounded-2xl border p-3.5 text-xs font-medium ${VERDICT_STYLE[sim.verdict]}`}>
              {sim.message}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
                <p className="text-[11px] text-slate-500 dark:text-off-white/55">Jatah sekarang</p>
                <p className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-off-white">
                  {formatIDR(sim.currentDailyLimit)}/hr
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
                <p className="text-[11px] text-slate-500 dark:text-off-white/55">Setelah beli</p>
                <p className="mt-0.5 font-bold tabular-nums text-amber-600 dark:text-warning">
                  {formatIDR(sim.newDailyLimit)}/hr
                </p>
              </div>
            </div>

            {sim.timeCost && (
              <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-off-white/70">
                <Clock className="h-3.5 w-3.5 text-warning" />
                <span>
                  Setara dengan <strong className="text-slate-900 dark:text-off-white">{sim.timeCost.formatted}</strong> kerja kerasmu.
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

