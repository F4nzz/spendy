import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, Home, Moon, RotateCcw, Settings, Sun, Wallet } from 'lucide-react';
import OnboardingModal from './components/OnboardingModal.jsx';
import QuickInputBar from './components/QuickInputBar.jsx';
import SafeToSpendCard from './components/SafeToSpendCard.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import SilentDrainCard from './components/SilentDrainCard.jsx';
import TransactionList from './components/TransactionList.jsx';
import {
  computeCycleStartDate,
  db,
  ensurePersistentStorage,
} from './db/database.js';
import {
  calculateAntiBoncosStreak,
  calculateBudgetSummary,
  formatIDR,
  toLocalDateKey,
} from './utils/budgetEngine.js';

const TABS = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'analytics', label: 'Analitik', Icon: BarChart3 },
  { id: 'settings', label: 'Pengaturan', Icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('spendy-theme') || 'dark';
    }
    return 'dark';
  });
  const [undoTx, setUndoTx] = useState(null);
  const undoTimerRef = useRef(null);

  useEffect(() => {
    ensurePersistentStorage();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('spendy-theme', theme);
  }, [theme]);

  const settings = useLiveQuery(
    async () => (await db.settings.get(1)) ?? null,
    [],
  );

  const allTransactions = useLiveQuery(
    () => db.transactions.orderBy('createdAt').reverse().toArray(),
    [],
  );

  useEffect(() => {
    if (!settings) return;
    const expectedStart = computeCycleStartDate(settings.resetDate);
    if (settings.cycleStartDate !== expectedStart) {
      db.settings.update(1, { cycleStartDate: expectedStart });
    }
  }, [settings]);

  function handleDeleteWithUndo(tx) {
    setUndoTx(tx);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => {
      setUndoTx(null);
    }, 4500);
  }

  async function handleUndoDelete() {
    if (!undoTx) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    const { id: _ignored, ...rest } = undoTx;
    setUndoTx(null);
    await db.transactions.add(rest);
  }

  if (settings === undefined || allTransactions === undefined) {
    return (
      <main className="min-h-screen bg-off-white text-slate-900 dark:bg-slate-dark dark:text-off-white flex items-center justify-center p-6">
        <p className="text-sm text-slate-500 dark:text-off-white/60">Memuat data lokal...</p>
      </main>
    );
  }

  if (settings === null) {
    return <OnboardingModal />;
  }

  const cycleStart = settings.cycleStartDate || toLocalDateKey(new Date());
  const cycleTransactions = allTransactions.filter(
    (tx) => toLocalDateKey(tx.createdAt) >= cycleStart,
  );
  const summary = calculateBudgetSummary(settings, cycleTransactions);
  const streak = calculateAntiBoncosStreak(settings, cycleTransactions);

  return (
    <div
      className={`min-h-screen bg-off-white text-slate-900 transition-colors dark:bg-slate-dark dark:text-off-white ${
        activeTab === 'home' ? 'pb-44' : 'pb-10'
      }`}
    >
      <main className="mx-auto max-w-md px-4 pt-5 space-y-5">
        <header className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-safe/15 text-emerald-600 dark:bg-safe/20 dark:text-safe">
                <Wallet className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 className="text-base font-bold leading-tight">Spendy</h1>
                <p className="text-[11px] text-slate-500 dark:text-off-white/55">
                  Sisa dana bebas: {formatIDR(summary.totalRemaining)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-off-white/70">
                Reset tgl {settings.resetDate}
              </span>
              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label="Ganti tema terang/gelap"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-off-white/80 dark:hover:bg-white/10"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <nav
            aria-label="Navigasi utama"
            className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-white/5"
          >
            {TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-safe text-slate-dark shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-off-white/70 dark:hover:text-off-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {activeTab === 'home' && (
          <div className="space-y-5">
            <SafeToSpendCard
              summary={summary}
              hourlyRate={settings.hourlyRate}
              streak={streak}
            />
            <TransactionList
              transactions={cycleTransactions}
              hourlyRate={settings.hourlyRate}
              onDeleteWithUndo={handleDeleteWithUndo}
            />
          </div>
        )}

        {activeTab === 'analytics' && (
          <SilentDrainCard
            transactions={cycleTransactions}
            summary={summary}
            cycleStartDate={cycleStart}
            isDark={theme === 'dark'}
          />
        )}

        {activeTab === 'settings' && <SettingsPanel settings={settings} />}
      </main>

      {undoTx && activeTab === 'home' && (
        <div className="fixed inset-x-0 bottom-28 z-30 flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs text-off-white shadow-xl border border-white/15">
            <span>
              <strong>{undoTx.title}</strong> dihapus
            </span>
            <button
              type="button"
              onClick={handleUndoDelete}
              className="inline-flex items-center gap-1 font-semibold text-safe hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Batalkan</span>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'home' && (
        <QuickInputBar
          hourlyRate={settings.hourlyRate}
          transactions={cycleTransactions}
        />
      )}
    </div>
  );
}
