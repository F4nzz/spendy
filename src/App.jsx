import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, Home, Settings, Wallet } from 'lucide-react';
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

  useEffect(() => {
    ensurePersistentStorage();
  }, []);

  const settings = useLiveQuery(
    async () => (await db.settings.get(1)) ?? null,
    [],
  );

  const allTransactions = useLiveQuery(
    () => db.transactions.orderBy('createdAt').reverse().toArray(),
    [],
  );

  // Deteksi pergantian siklus otomatis saat melewati tanggal reset
  useEffect(() => {
    if (!settings) return;
    const expectedStart = computeCycleStartDate(settings.resetDate);
    if (settings.cycleStartDate !== expectedStart) {
      db.settings.update(1, { cycleStartDate: expectedStart });
    }
  }, [settings]);

  if (settings === undefined || allTransactions === undefined) {
    return (
      <main className="min-h-screen bg-slate-dark text-off-white flex items-center justify-center p-6">
        <p className="text-sm text-off-white/60">Memuat data lokal...</p>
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

  return (
    <div className={`min-h-screen bg-slate-dark text-off-white ${activeTab === 'home' ? 'pb-40' : 'pb-10'}`}>
      <main className="mx-auto max-w-md px-4 pt-5 space-y-5">
        <header className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-safe/20 text-safe">
                <Wallet className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 className="text-base font-bold leading-tight">Spendy</h1>
                <p className="text-[11px] text-off-white/55">
                  Sisa dana bebas: {formatIDR(summary.totalRemaining)}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-off-white/70">
              Reset tgl {settings.resetDate}
            </span>
          </div>

          <nav
            aria-label="Navigasi utama"
            className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1"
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
                      : 'text-off-white/70 hover:text-off-white'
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
            <SafeToSpendCard summary={summary} hourlyRate={settings.hourlyRate} />
            <TransactionList
              transactions={cycleTransactions}
              hourlyRate={settings.hourlyRate}
            />
          </div>
        )}

        {activeTab === 'analytics' && (
          <SilentDrainCard
            transactions={cycleTransactions}
            summary={summary}
            cycleStartDate={cycleStart}
          />
        )}

        {activeTab === 'settings' && <SettingsPanel settings={settings} />}
      </main>

      {activeTab === 'home' && <QuickInputBar hourlyRate={settings.hourlyRate} />}
    </div>
  );
}
