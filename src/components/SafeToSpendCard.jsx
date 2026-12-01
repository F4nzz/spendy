import { CalendarClock, Clock, ShieldCheck, AlertTriangle, Flame } from 'lucide-react';
import { calculateTimeCost, formatIDR } from '../utils/budgetEngine.js';

const STATUS_STYLES = {
  safe: {
    border: 'border-safe/40',
    bg: 'bg-gradient-to-br from-safe/20 via-safe/10 to-slate-900',
    badgeBg: 'bg-safe/20 text-safe',
    amountText: 'text-safe',
    label: 'Aman',
    Icon: ShieldCheck,
  },
  warning: {
    border: 'border-warning/45',
    bg: 'bg-gradient-to-br from-warning/20 via-warning/10 to-slate-900',
    badgeBg: 'bg-warning/20 text-warning',
    amountText: 'text-warning',
    label: 'Menipis',
    Icon: AlertTriangle,
  },
  overbudget: {
    border: 'border-overbudget/45',
    bg: 'bg-gradient-to-br from-overbudget/20 via-overbudget/10 to-slate-900',
    badgeBg: 'bg-overbudget/20 text-overbudget',
    amountText: 'text-overbudget',
    label: 'Overbudget',
    Icon: Flame,
  },
};

export default function SafeToSpendCard({ summary, hourlyRate }) {
  const theme = STATUS_STYLES[summary.status] || STATUS_STYLES.safe;
  const StatusIcon = theme.Icon;
  const spentTimeCost = calculateTimeCost(summary.spentToday, hourlyRate);

  return (
    <section
      className={`rounded-3xl border ${theme.border} ${theme.bg} p-5 shadow-xl space-y-4`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${theme.badgeBg}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          <span>{theme.label}</span>
        </span>

        <span className="inline-flex items-center gap-1 text-xs text-off-white/70">
          <CalendarClock className="h-3.5 w-3.5" />
          <span>{summary.remainingDays} hari menuju reset</span>
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-xs text-off-white/75">{summary.microcopy}</p>
        <p className={`text-3xl font-extrabold tracking-tight ${theme.amountText}`}>
          {formatIDR(summary.todayRemaining)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
        <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
          <p className="text-off-white/55">Jatah awal hari ini</p>
          <p className="font-semibold text-off-white">
            {formatIDR(summary.todayInitialLimit)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
          <p className="text-off-white/55">Terpakai hari ini</p>
          <p className="font-semibold text-off-white">
            {formatIDR(summary.spentToday)}
          </p>
        </div>
      </div>

      {spentTimeCost && (
        <div className="flex items-center gap-1.5 text-[11px] text-off-white/65">
          <Clock className="h-3.5 w-3.5 text-warning" />
          <span>
            Jajan hari ini = <strong className="text-off-white">{spentTimeCost.formatted}</strong> waktu kerjamu
          </span>
        </div>
      )}
    </section>
  );
}

