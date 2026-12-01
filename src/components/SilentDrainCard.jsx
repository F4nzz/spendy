import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { CalendarRange, Flame, Share2, ShieldAlert, TrendingUp } from 'lucide-react';
import {
  calculateCategoryProgress,
  calculateCycleHistory,
  formatIDR,
  toLocalDateKey,
} from '../utils/budgetEngine.js';
import { shareOrDownloadWrappedCard } from '../utils/wrappedCard.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

function buildDailyComparison(transactions, cycleStartDate, dailyLimit) {
  const today = new Date();
  const labels = [];
  const actuals = [];
  const limits = [];

  const totalsByDay = new Map();
  for (const tx of transactions) {
    if (tx.type && tx.type !== 'expense') continue;
    const key = toLocalDateKey(tx.createdAt);
    totalsByDay.set(key, (totalsByDay.get(key) || 0) + (tx.amount || 0));
  }

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = toLocalDateKey(d);
    if (key < cycleStartDate) continue;

    labels.push(
      d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    );
    actuals.push(totalsByDay.get(key) || 0);
    limits.push(Math.max(0, dailyLimit));
  }

  return { labels, actuals, limits };
}

export default function SilentDrainCard({
  transactions,
  allTransactions = [],
  summary,
  cycleStartDate,
  categoryCaps = {},
  streak = 0,
  isDark = true,
}) {
  const categoryStats = new Map();

  for (const tx of transactions) {
    if (tx.type && tx.type !== 'expense') continue;
    const cat = tx.category || 'Lainnya';
    const prev = categoryStats.get(cat) || { category: cat, count: 0, total: 0 };
    prev.count += 1;
    prev.total += tx.amount || 0;
    categoryStats.set(cat, prev);
  }

  const topFrequent = Array.from(categoryStats.values()).sort(
    (a, b) => b.count - a.count || b.total - a.total,
  );
  const maxCount = topFrequent[0]?.count || 1;

  const daily = buildDailyComparison(
    transactions,
    cycleStartDate,
    summary.todayInitialLimit,
  );

  const chartData = {
    labels: daily.labels,
    datasets: [
      {
        label: 'Pengeluaran',
        data: daily.actuals,
        backgroundColor: daily.actuals.map((val, idx) =>
          val > daily.limits[idx] ? '#EF4444' : '#10B981',
        ),
        borderRadius: 6,
      },
      {
        label: 'Batas Harian',
        data: daily.limits,
        backgroundColor: 'rgba(248, 250, 252, 0.18)',
        borderRadius: 6,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: isDark ? '#F8FAFC' : '#0F172A',
          boxWidth: 10,
          font: { size: 11 },
        },
      },
    },
    scales: {
      x: {
        ticks: {
          color: isDark ? 'rgba(248,250,252,0.65)' : 'rgba(15,23,42,0.65)',
          font: { size: 10 },
        },
        grid: { display: false },
      },
      y: {
        ticks: {
          color: isDark ? 'rgba(248,250,252,0.65)' : 'rgba(15,23,42,0.65)',
          font: { size: 10 },
          callback: (val) => `${Math.round(val / 1000)}rb`,
        },
        grid: {
          color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)',
        },
      },
    },
  };

  const expenseCount = transactions.filter((t) => !t.type || t.type === 'expense').length;
  const activeDays = Math.max(1, daily.labels.length);
  const avgDailySpend = Math.round(summary.totalSpent / activeDays);
  const capsProgress = calculateCategoryProgress(categoryCaps, transactions);
  const cycleHistory = calculateCycleHistory(allTransactions.length ? allTransactions : transactions);

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() =>
          shareOrDownloadWrappedCard({
            summary,
            streak,
            topCategory: topFrequent[0] || null,
            cycleStartDate,
          })
        }
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3 text-xs font-bold text-slate-dark shadow-md shadow-safe/20 transition active:scale-[0.98] hover:brightness-110"
      >
        <Share2 className="h-4 w-4" />
        <span>Bagikan / Simpan Kartu Rapor Siklus (Spendy Wrapped)</span>
      </button>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
          <p className="text-[11px] text-slate-500 dark:text-off-white/55">
            Total keluar siklus
          </p>
          <p className="mt-1 text-lg font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-off-white">
            {formatIDR(summary.totalSpent)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-off-white/45">
            {expenseCount} transaksi
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
          <p className="text-[11px] text-slate-500 dark:text-off-white/55">
            Rata-rata / hari
          </p>
          <p className="mt-1 text-lg font-extrabold tracking-tight tabular-nums text-emerald-600 dark:text-safe">
            {formatIDR(avgDailySpend)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-off-white/45">
            {activeDays} hari aktif
          </p>
        </div>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-warning" />
            <h2 className="text-sm font-bold">Silent Drain Radar</h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-off-white/55">
            Berdasarkan frekuensi
          </span>
        </div>

        {topFrequent.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-off-white/55">
            Belum ada transaksi di siklus ini untuk dianalisis.
          </p>
        ) : (
          <ul className="space-y-3">
            {topFrequent.map((item) => {
              const widthPct = Math.round((item.count / maxCount) * 100);
              return (
                <li key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900 dark:text-off-white">
                      {item.category}{' '}
                      <span className="text-amber-600 dark:text-warning font-semibold">
                        ({item.count}x)
                      </span>
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-off-white/90">
                      {formatIDR(item.total)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-warning"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-safe" />
          <h2 className="text-sm font-bold">Perbandingan Harian (7 Hari Terakhir)</h2>
        </div>

        {daily.labels.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-off-white/55">
            Data harian akan muncul di sini.
          </p>
        ) : (
          <div className="h-52">
            <Bar data={chartData} options={chartOptions} />
          </div>
        )}
      </section>

      {capsProgress.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-warning" />
            <h2 className="text-sm font-bold">Batas Anggaran Kategori</h2>
          </div>
          <ul className="space-y-2.5">
            {capsProgress.map((cap) => (
              <li key={cap.category} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium">{cap.category}</span>
                  <span className={`tabular-nums font-semibold ${cap.isOver ? 'text-overbudget' : ''}`}>
                    {formatIDR(cap.spent)} / {formatIDR(cap.limit)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className={`h-full rounded-full ${cap.isOver ? 'bg-overbudget' : 'bg-safe'}`}
                    style={{ width: `${cap.pct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cycleHistory.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-sky-500" />
            <h2 className="text-sm font-bold">Riwayat Pengeluaran Bulanan</h2>
          </div>
          <ul className="space-y-2">
            {cycleHistory.map((m) => (
              <li
                key={m.monthKey}
                className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-white/5"
              >
                <div>
                  <p className="font-semibold">{m.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-off-white/55">
                    {m.count} transaksi
                  </p>
                </div>
                <span className="font-bold tabular-nums">{formatIDR(m.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

