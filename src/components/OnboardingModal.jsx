import { useState } from 'react';
import { Calendar, Clock, PiggyBank, Receipt, Sparkles, Wallet } from 'lucide-react';
import { computeCycleStartDate, db, ensureDefaultWallets } from '../db/database.js';

function formatIDR(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function parseNumericInput(raw) {
  const digits = String(raw).replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export default function OnboardingModal() {
  const [cycleBudget, setCycleBudget] = useState('3000000');
  const [fixedBills, setFixedBills] = useState('1000000');
  const [savingsTarget, setSavingsTarget] = useState('500000');
  const [resetDate, setResetDate] = useState('25');
  const [enableTimeCost, setEnableTimeCost] = useState(true);
  const [workDaysPerMonth, setWorkDaysPerMonth] = useState('22');
  const [workHoursPerDay, setWorkHoursPerDay] = useState('8');
  const [targetWalletType, setTargetWalletType] = useState('bank');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const budgetNum = parseNumericInput(cycleBudget);
  const billsNum = parseNumericInput(fixedBills);
  const savingsNum = parseNumericInput(savingsTarget);
  const resetNum = Math.min(31, Math.max(1, Number(resetDate) || 1));
  const freeFunds = budgetNum - billsNum - savingsNum;

  const daysNum = Math.max(1, Number(workDaysPerMonth) || 22);
  const hoursNum = Math.max(1, Number(workHoursPerDay) || 8);
  const hourlyRate = enableTimeCost && budgetNum > 0
    ? Math.round(budgetNum / (daysNum * hoursNum))
    : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (budgetNum <= 0) {
      setError('Saldo bersih awal harus lebih dari Rp 0.');
      return;
    }
    if (freeFunds <= 0) {
      setError('Dana bebas tersisa harus positif setelah dikurangi tagihan & tabungan.');
      return;
    }

    setSaving(true);
    try {
      await ensureDefaultWallets();
      const wallets = await db.wallets.toArray();
      const chosenWallet =
        targetWalletType !== 'none'
          ? wallets.find((w) => w.type === targetWalletType) || wallets[0]
          : null;
      const cycleStartDate = computeCycleStartDate(resetNum);

      if (chosenWallet) {
        await db.wallets.update(chosenWallet.id, {
          initialBalance: (chosenWallet.initialBalance || 0) + freeFunds,
        });
      }

      await db.settings.put({
        id: 1,
        cycleBudget: budgetNum,
        fixedBills: billsNum,
        savingsTarget: savingsNum,
        resetDate: resetNum,
        cycleStartDate,
        lastPaydayCreditedCycle: chosenWallet ? cycleStartDate : '',
        paydayWalletId: chosenWallet?.id ?? null,
        workDaysPerMonth: enableTimeCost ? daysNum : 0,
        workHoursPerDay: enableTimeCost ? hoursNum : 0,
        hourlyRate,
        currency: 'IDR',
      });
    } catch {
      setError('Gagal menyimpan pengaturan ke penyimpanan lokal.');
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-dark text-off-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/90 p-6 shadow-2xl space-y-5">
        <header className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full bg-safe/15 px-3 py-1 text-xs font-semibold text-safe">
            <Sparkles className="h-3.5 w-3.5" />
            <span>100% Offline • Zero Login</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Atur Siklus Spendy-mu</h1>
          <p className="text-sm text-off-white/65">
            Isi parameter dasar sekali saja untuk menghitung batas aman jajan harianmu.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-off-white/80">
              <Wallet className="h-3.5 w-3.5 text-safe" />
              Saldo Bersih / Pemasukan Siklus (Rp)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={cycleBudget}
              onChange={(e) => setCycleBudget(e.target.value)}
              placeholder="3000000"
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-off-white outline-none focus:border-safe"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-off-white/80">
                <Receipt className="h-3.5 w-3.5 text-warning" />
                Alokasi Tagihan
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={fixedBills}
                onChange={(e) => setFixedBills(e.target.value)}
                placeholder="1000000"
                className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-off-white outline-none focus:border-safe"
              />
              <span className="block text-[10px] text-off-white/50">
                Dana dikunci (kos, cicilan)
              </span>
            </label>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-off-white/80">
                <PiggyBank className="h-3.5 w-3.5 text-safe" />
                Alokasi Tabungan
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(e.target.value)}
                placeholder="500000"
                className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-off-white outline-none focus:border-safe"
              />
              <span className="block text-[10px] text-off-white/50">
                Dana disisihkan di awal
              </span>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-off-white/80">
              <Calendar className="h-3.5 w-3.5 text-safe" />
              Tanggal Reset / Gajian (1–31)
            </span>
            <input
              type="number"
              min="1"
              max="31"
              value={resetDate}
              onChange={(e) => setResetDate(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-off-white outline-none focus:border-safe"
            />
          </label>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 space-y-3">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="flex items-center gap-1.5 text-xs font-medium text-off-white/85">
                <Clock className="h-3.5 w-3.5 text-warning" />
                Aktifkan Time-Cost Reality Check
              </span>
              <input
                type="checkbox"
                checked={enableTimeCost}
                onChange={(e) => setEnableTimeCost(e.target.checked)}
                className="h-4 w-4 accent-safe"
              />
            </label>

            {enableTimeCost && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="block space-y-1">
                  <span className="text-[11px] text-off-white/60">Hari kerja / bulan</span>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={workDaysPerMonth}
                    onChange={(e) => setWorkDaysPerMonth(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-slate-dark px-3 py-1.5 text-xs text-off-white outline-none focus:border-safe"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-off-white/60">Jam kerja / hari</span>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={workHoursPerDay}
                    onChange={(e) => setWorkHoursPerDay(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-slate-dark px-3 py-1.5 text-xs text-off-white outline-none focus:border-safe"
                  />
                </label>
                <p className="col-span-2 text-[11px] text-off-white/60">
                  Nilai waktu kerjamu: <strong className="text-off-white">{formatIDR(hourlyRate)}/jam</strong>
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-off-white/70">Dana Bebas Siklus Ini</span>
              <span className={`text-sm font-bold ${freeFunds > 0 ? 'text-safe' : 'text-overbudget'}`}>
                {formatIDR(freeFunds)}
              </span>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] text-off-white/60">
                Masukkan dana bebas ini ke dompet:
              </span>
              <select
                value={targetWalletType}
                onChange={(e) => setTargetWalletType(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-dark px-3 py-2 text-xs text-off-white outline-none focus:border-safe"
              >
                <option value="bank">Bank (Otomatis jadi saldo awal Bank)</option>
                <option value="ewallet">E-Wallet</option>
                <option value="cash">Tunai (Cash)</option>
                <option value="none">Nanti saya isi manual di Dompet</option>
              </select>
            </label>
          </div>

          {error && (
            <p className="rounded-xl bg-overbudget/15 px-3 py-2 text-xs text-overbudget">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-safe px-4 py-3 text-sm font-semibold text-slate-dark transition hover:brightness-110 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Mulai Pakai Spendy'}
          </button>
        </form>
      </div>
    </div>
  );
}

