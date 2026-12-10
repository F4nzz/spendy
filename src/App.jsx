import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  ClipboardList,
  Eye,
  EyeOff,
  Home,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import ImpulseCheckModal from './components/ImpulseCheckModal.jsx';
import OnboardingModal from './components/OnboardingModal.jsx';
import PinLockScreen from './components/PinLockScreen.jsx';
import PlannerTab from './components/PlannerTab.jsx';
import QuickInputBar from './components/QuickInputBar.jsx';
import SafeToSpendCard from './components/SafeToSpendCard.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import SilentDrainCard from './components/SilentDrainCard.jsx';
import TransactionList from './components/TransactionList.jsx';
import WalletStrip from './components/WalletStrip.jsx';
import {
  computeCycleStartDate,
  creditPaydayToWallet,
  db,
  ensureDefaultWallets,
  ensurePersistentStorage,
  processDueRecurringTransactions,
} from './db/database.js';
import {
  calculateAntiBoncosStreak,
  calculateBudgetSummary,
  calculateWalletBalances,
  formatIDR,
  toLocalDateKey,
} from './utils/budgetEngine.js';

const TABS = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'planner', label: 'Rencana', Icon: ClipboardList },
  { id: 'analytics', label: 'Analitik', Icon: BarChart3 },
  { id: 'settings', label: 'Atur', Icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('spendy-theme') || 'dark';
    }
    return 'dark';
  });
  const [isPrivacyMode, setIsPrivacyMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('spendy-privacy') === '1';
    }
    return false;
  });
  const [showImpulseModal, setShowImpulseModal] = useState(false);
  const [undoTx, setUndoTx] = useState(null);
  const undoTimerRef = useRef(null);

  useEffect(() => {
    ensurePersistentStorage();
    ensureDefaultWallets();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('spendy-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('spendy-privacy', isPrivacyMode ? '1' : '0');
  }, [isPrivacyMode]);

  const settings = useLiveQuery(
    async () => (await db.settings.get(1)) ?? null,
    [],
  );

  const allTransactions = useLiveQuery(
    () => db.transactions.orderBy('createdAt').reverse().toArray(),
    [],
  );

  const rawWallets = useLiveQuery(() => db.wallets.toArray(), []);
  const bills = useLiveQuery(() => db.bills.toArray(), []);
  const recurring = useLiveQuery(() => db.recurring.toArray(), []);
  const goals = useLiveQuery(() => db.goals.toArray(), []);

  useEffect(() => {
    if (!settings) return;
    let cancelled = false;

    async function syncCycle() {
      const expectedStart = computeCycleStartDate(settings.resetDate);
      if (settings.cycleStartDate !== expectedStart) {
        await db.settings.update(1, { cycleStartDate: expectedStart });
        if (!cancelled) {
          await creditPaydayToWallet(settings, expectedStart);
        }
      }
      if (!cancelled) {
        await processDueRecurringTransactions(expectedStart);
      }
    }

    syncCycle();
    return () => {
      cancelled = true;
    };
  }, [settings]);

  // Pengingat harian lokal jika diaktifkan dan sudah melewati jam pengingat
  useEffect(() => {
    if (!settings?.reminderEnabled || typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;

    const todayKey = toLocalDateKey(new Date());
    if (localStorage.getItem('spendy-last-reminder') === todayKey) return;

    const [hh, mm] = (settings.reminderTime || '21:00').split(':').map(Number);
    const now = new Date();
    if (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm)) {
      localStorage.setItem('spendy-last-reminder', todayKey);
      new Notification('Spendy — Cek Jajan Hari Ini', {
        body: 'Jangan lupa catat pengeluaranmu hari ini biar streak anti-boncos tetap aman!',
        icon: '/icons/icon-192.png',
      });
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

  if (
    settings === undefined ||
    allTransactions === undefined ||
    rawWallets === undefined ||
    bills === undefined ||
    recurring === undefined ||
    goals === undefined
  ) {
    return (
      <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-dark dark:text-off-white flex items-center justify-center p-6">
        <p className="text-sm text-slate-500 dark:text-off-white/60">Memuat data lokal...</p>
      </main>
    );
  }

  if (settings === null) {
    return <OnboardingModal />;
  }

  if (settings.pinHash && !isUnlocked) {
    return (
      <PinLockScreen
        expectedHash={settings.pinHash}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  const cycleStart = settings.cycleStartDate || toLocalDateKey(new Date());
  const cycleTransactions = allTransactions.filter(
    (tx) => toLocalDateKey(tx.createdAt) >= cycleStart,
  );
  const walletsWithBalances = calculateWalletBalances(rawWallets, allTransactions);
  const totalWalletBalance = walletsWithBalances.reduce(
    (sum, w) => sum + (w.balance || 0),
    0,
  );
  const summary = calculateBudgetSummary(
    settings,
    cycleTransactions,
    new Date(),
    totalWalletBalance,
  );
  const streak = calculateAntiBoncosStreak(
    settings,
    cycleTransactions,
    new Date(),
    totalWalletBalance,
  );

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 transition-colors dark:bg-slate-dark dark:text-off-white ${
        activeTab === 'home' ? 'pb-44' : 'pb-12'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-safe/10 via-transparent to-transparent dark:from-safe/15"
      />
      <main className="relative mx-auto max-w-md px-4 pt-5 space-y-5">
        <header className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-slate-dark shadow-md shadow-safe/25">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-extrabold tracking-tight leading-tight">
                  Spendy
                </h1>
                <p className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-off-white/60">
                  Sisa uang jajan: {isPrivacyMode ? 'Rp ••••••' : formatIDR(summary.totalRemaining)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="rounded-full border border-slate-200 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-slate-600 backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:text-off-white/70">
                Gajian tgl {settings.resetDate}
              </span>
              <button
                type="button"
                onClick={() => setIsPrivacyMode((prev) => !prev)}
                aria-label="Sembunyikan/tampilkan nominal saldo"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-700 backdrop-blur-sm transition active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-off-white/80 dark:hover:bg-white/10"
              >
                {isPrivacyMode ? <EyeOff className="h-4 w-4 text-warning" /> : <Eye className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label="Ganti tema terang/gelap"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-700 backdrop-blur-sm transition active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-off-white/80 dark:hover:bg-white/10"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <nav
            aria-label="Navigasi utama"
            className="grid grid-cols-4 gap-1 rounded-2xl border border-slate-200/90 bg-white/80 p-1 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-white/5"
          >
            {TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition active:scale-[0.98] ${
                    active
                      ? 'bg-safe text-slate-dark shadow-sm shadow-safe/25'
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
              isPrivacyMode={isPrivacyMode}
              totalWalletBalance={totalWalletBalance}
              onOpenImpulseCheck={() => setShowImpulseModal(true)}
            />
            <WalletStrip
              wallets={walletsWithBalances}
              isPrivacyMode={isPrivacyMode}
            />
            <TransactionList
              transactions={cycleTransactions}
              hourlyRate={settings.hourlyRate}
              wallets={walletsWithBalances}
              isPrivacyMode={isPrivacyMode}
              onDeleteWithUndo={handleDeleteWithUndo}
            />
          </div>
        )}

        {activeTab === 'planner' && (
          <PlannerTab
            bills={bills.filter((b) => b.cycleStartDate === cycleStart)}
            recurring={recurring}
            goals={goals}
            wallets={walletsWithBalances}
            cycleStartDate={cycleStart}
          />
        )}

        {activeTab === 'analytics' && (
          <SilentDrainCard
            transactions={cycleTransactions}
            allTransactions={allTransactions}
            summary={summary}
            cycleStartDate={cycleStart}
            categoryCaps={settings.categoryCaps || {}}
            streak={streak}
            isDark={theme === 'dark'}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            settings={settings}
            wallets={walletsWithBalances}
          />
        )}
      </main>

      {showImpulseModal && (
        <ImpulseCheckModal
          settings={settings}
          transactions={cycleTransactions}
          totalWalletBalance={totalWalletBalance}
          onClose={() => setShowImpulseModal(false)}
        />
      )}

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
          wallets={walletsWithBalances}
        />
      )}
    </div>
  );
}
