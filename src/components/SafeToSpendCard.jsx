import {
  AlertTriangle,
  CalendarClock,
  Clock,
  Flame,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { calculateTimeCost, formatIDR } from '../utils/budgetEngine.js';

const STATUS_STYLES = {
  safe: {
    border: 'border-safe/35',
    bg: 'bg-gradient-to-br from-safe/15 via-safe/5 to-white dark:from-safe/20 dark:via-safe/10 dark:to-slate-900',
    badgeBg: 'bg-safe/15 text-emerald-700 dark:bg-safe/20 dark:text-safe',
    barBg: 'bg-safe',
    amountText: 'text-emerald-600 dark:text-safe',
    label: 'Aman',
    Icon: ShieldCheck,
  },
  warning: {
    border: 'border-warning/40',
    bg: 'bg-gradient-to-br from-warning/15 via-warning/5 to-white dark:from-warning/20 dark:via-warning/10 dark:to-slate-900',
    badgeBg: 'bg-warning/15 text-amber-700 dark:bg-warning/20 dark:text-warning',
    barBg: 'bg-warning',
    amountText: 'text-amber-600 dark:text-warning',
    label: 'Menipis',
    Icon: AlertTriangle,
  },
  overbudget: {
    border: 'border-overbudget/40',
    bg: 'bg-gradient-to-br from-overbudget/15 via-overbudget/5 to-white dark:from-overbudget/20 dark:via-overbudget/10 dark:to-slate-900',
    badgeBg: 'bg-overbudget/15 text-red-700 dark:bg-overbudget/20 dark:text-overbudget',
    barBg: 'bg-overbudget',
    amountText: 'text-red-600 dark:text-overbudget',
    label: 'Overbudget',
    Icon: Flame,
  },
};

export default function SafeToSpendCard({ summary, hourlyRate, streak = 0 }) {
  const theme = STATUS_STYLES[summary.status] || STATUS_STYLES.safe;
  const StatusIcon = theme.Icon;
  const spentTimeCost = calculateTimeCost(summary.spentToday, hourlyRate);

  return (
    <section
      className={`rounded-3xl border ${theme.border} ${theme.bg} p-5 shadow-lg space-y-4 transition-colors`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${theme.badgeBg}`}
          >
            <StatusIcon className="h-3.5 w-3.5" />
            <span>{theme.label}</span>
          </span>

          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-600 dark:text-warning">
              <Zap className="h-3 w-3" />
              <span>{streak} hari anti-boncos</span>
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-off-white/70">
          <CalendarClock className="h-3.5 w-3.5" />
          <span>{summary.remainingDays} hari ke reset</span>
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-xs text-slate-600 dark:text-off-white/75">{summary.microcopy}</p>
        <p className={`text-3xl font-extrabold tracking-tight ${theme.amountText}`}>
          {formatIDR(summary.todayRemaining)}
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-off-white/60">
          <span>Sisa kuota hari ini</span>
          <span className="font-semibold">{summary.todayProgressPct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div
            className={`h-full rounded-full ${theme.barBg} transition-all duration-500`}
            style={{ width: `${summary.todayProgressPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
        <div className="rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-2 dark:border-white/10 dark:bg-black/20">
          <p className="text-slate-500 dark:text-off-white/55">Jatah awal hari ini</p>
          <p className="font-semibold text-slate-900 dark:text-off-white">
            {formatIDR(summary.todayInitialLimit)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-2 dark:border-white/10 dark:bg-black/20">
          <p className="text-slate-500 dark:text-off-white/55">Terpakai hari ini</p>
          <p className="font-semibold text-slate-900 dark:text-off-white">
            {formatIDR(summary.spentToday)}
          </p>
        </div>
      </div>

      {spentTimeCost && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-off-white/65">
          <Clock className="h-3.5 w-3.5 text-warning" />
          <span>
            Jajan hari ini ={' '}
            <strong className="text-slate-900 dark:text-off-white">
              {spentTimeCost.formatted}
            </strong>{' '}
            waktu kerjamu
          </span>
        </div>
      )}
    </section>
  );
}
