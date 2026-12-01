import {
  AlertTriangle,
  Calculator,
  CalendarClock,
  Clock,
  Flame,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { calculateTimeCost, formatIDR } from '../utils/budgetEngine.js';

const STATUS_STYLES = {
  safe: {
    shell:
      'border-emerald-200/90 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 shadow-emerald-500/10 dark:border-safe/30 dark:from-emerald-950/70 dark:via-slate-900 dark:to-slate-950 dark:shadow-safe/10',
    glow: 'bg-safe/25 dark:bg-safe/20',
    badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:bg-safe/20 dark:text-safe',
    barBg: 'bg-gradient-to-r from-emerald-500 to-teal-400',
    amountText: 'text-emerald-600 dark:text-emerald-400',
    label: 'Aman',
    Icon: ShieldCheck,
  },
  warning: {
    shell:
      'border-amber-200/90 bg-gradient-to-br from-amber-50 via-white to-orange-50/70 shadow-amber-500/10 dark:border-warning/35 dark:from-amber-950/60 dark:via-slate-900 dark:to-slate-950 dark:shadow-warning/10',
    glow: 'bg-warning/25 dark:bg-warning/20',
    badgeBg: 'bg-amber-500/15 text-amber-700 dark:bg-warning/20 dark:text-warning',
    barBg: 'bg-gradient-to-r from-amber-500 to-orange-400',
    amountText: 'text-amber-600 dark:text-amber-400',
    label: 'Menipis',
    Icon: AlertTriangle,
  },
  overbudget: {
    shell:
      'border-red-200/90 bg-gradient-to-br from-red-50 via-white to-rose-50/70 shadow-red-500/10 dark:border-overbudget/35 dark:from-red-950/60 dark:via-slate-900 dark:to-slate-950 dark:shadow-overbudget/10',
    glow: 'bg-overbudget/25 dark:bg-overbudget/20',
    badgeBg: 'bg-red-500/15 text-red-700 dark:bg-overbudget/20 dark:text-overbudget',
    barBg: 'bg-gradient-to-r from-red-500 to-rose-400',
    amountText: 'text-red-600 dark:text-red-400',
    label: 'Overbudget',
    Icon: Flame,
  },
};

export default function SafeToSpendCard({
  summary,
  hourlyRate,
  streak = 0,
  isPrivacyMode = false,
  totalWalletBalance = 0,
  useWalletAsBudget = false,
  onSyncToWallets,
  onOpenImpulseCheck,
}) {
  const theme = STATUS_STYLES[summary.status] || STATUS_STYLES.safe;
  const StatusIcon = theme.Icon;
  const spentTimeCost = calculateTimeCost(summary.spentToday, hourlyRate);
  const displayMoney = (val) => (isPrivacyMode ? 'Rp ••••••' : formatIDR(val));
  const hasWalletMismatch =
    !useWalletAsBudget && totalWalletBalance > 0 && totalWalletBalance < summary.totalRemaining;

  return (
    <section
      className={`relative overflow-hidden rounded-[28px] border p-5 shadow-xl space-y-5 transition-all ${theme.shell}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl ${theme.glow}`}
      />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${theme.badgeBg}`}
          >
            <StatusIcon className="h-3.5 w-3.5" />
            <span>{theme.label}</span>
          </span>

          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              <Zap className="h-3 w-3" />
              <span>{streak} hari aman</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenImpulseCheck && (
            <button
              type="button"
              onClick={onOpenImpulseCheck}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-safe dark:border-white/15 dark:bg-white/10 dark:text-off-white"
            >
              <Calculator className="h-3 w-3 text-safe" />
              <span>Cek Beli?</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-off-white/75">
            <CalendarClock className="h-3.5 w-3.5" />
            <span>{summary.remainingDays} hari</span>
          </span>
        </div>
      </div>

      <div className="relative space-y-1">
        <p className="text-xs font-medium text-slate-600 dark:text-off-white/70">
          {summary.microcopy}
        </p>
        <p
          className={`text-4xl font-extrabold tracking-tight tabular-nums ${theme.amountText}`}
        >
          {displayMoney(summary.todayRemaining)}
        </p>
      </div>

      <div className="relative space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-off-white/60">
          <span>Kuota aman tersisa</span>
          <span className="font-bold tabular-nums">{summary.todayProgressPct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
          <div
            className={`h-full rounded-full ${theme.barBg} transition-all duration-500`}
            style={{ width: `${summary.todayProgressPct}%` }}
          />
        </div>
      </div>

      <div className="relative grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 backdrop-blur-sm dark:border-white/10 dark:bg-white/5">
          <p className="text-[11px] text-slate-500 dark:text-off-white/55">Batas hari ini</p>
          <p className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-off-white">
            {displayMoney(summary.todayInitialLimit)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 backdrop-blur-sm dark:border-white/10 dark:bg-white/5">
          <p className="text-[11px] text-slate-500 dark:text-off-white/55">Terpakai hari ini</p>
          <p className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-off-white">
            {displayMoney(summary.spentToday)}
          </p>
        </div>
      </div>

      {spentTimeCost && (
        <div className="relative flex items-center gap-1.5 rounded-xl bg-black/5 px-3 py-2 text-[11px] text-slate-600 dark:bg-white/5 dark:text-off-white/70">
          <Clock className="h-3.5 w-3.5 shrink-0 text-warning" />
          <span>
            Jajan hari ini ={' '}
            <strong className="text-slate-900 dark:text-off-white">
              {spentTimeCost.formatted}
            </strong>{' '}
            waktu kerjamu
          </span>
        </div>
      )}

      {hasWalletMismatch && onSyncToWallets && (
        <div className="relative flex items-center justify-between gap-2 rounded-2xl border border-warning/35 bg-warning/10 px-3 py-2 text-[11px]">
          <span className="text-amber-800 dark:text-amber-200">
            Uang real di dompet ({displayMoney(totalWalletBalance)}) lebih kecil dari rencana sisa jajan.
          </span>
          <button
            type="button"
            onClick={onSyncToWallets}
            className="shrink-0 rounded-lg bg-warning px-2.5 py-1 font-semibold text-slate-dark hover:brightness-110"
          >
            Pakai Real
          </button>
        </div>
      )}
    </section>
  );
}
