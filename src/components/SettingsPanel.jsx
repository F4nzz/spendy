import { useRef, useState } from 'react';
import { Bell, Check, Download, FileSpreadsheet, Lock, PiggyBank, Receipt, Save, ShieldAlert, Upload } from 'lucide-react';
import { computeCycleStartDate, creditPaydayToWallet, db } from '../db/database.js';
import { formatIDR } from '../utils/budgetEngine.js';
import { hashPin } from '../utils/pinLock.js';
import { CATEGORIES } from '../utils/smartParser.js';
import {
  exportBackupJson,
  exportTransactionsCsv,
  importBackupData,
  validateBackupPayload,
} from '../utils/dataTransfer.js';

function parseNumericInput(raw) {
  const digits = String(raw).replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white';

export default function SettingsPanel({ settings, wallets = [] }) {
  const [cycleBudget, setCycleBudget] = useState(String(settings.cycleBudget || 0));
  const [fixedBills, setFixedBills] = useState(String(settings.fixedBills || 0));
  const [savingsTarget, setSavingsTarget] = useState(String(settings.savingsTarget || 0));
  const [resetDate, setResetDate] = useState(String(settings.resetDate || 25));
  const [enableTimeCost, setEnableTimeCost] = useState(settings.hourlyRate > 0);
  const [workDaysPerMonth, setWorkDaysPerMonth] = useState(
    String(settings.workDaysPerMonth || 22),
  );
  const [workHoursPerDay, setWorkHoursPerDay] = useState(
    String(settings.workHoursPerDay || 8),
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');
  const [pendingImport, setPendingImport] = useState(null);
  const [transferMsg, setTransferMsg] = useState('');
  const [transferError, setTransferError] = useState('');
  const [categoryCaps, setCategoryCaps] = useState(settings.categoryCaps || {});
  const [pinInput, setPinInput] = useState('');
  const [securityMsg, setSecurityMsg] = useState('');
  const [paydayWalletId, setPaydayWalletId] = useState(
    String(
      settings.paydayWalletId ||
        wallets.find((w) => w.type === 'bank')?.id ||
        wallets[0]?.id ||
        '',
    ),
  );
  const [paydayMsg, setPaydayMsg] = useState('');
  const fileInputRef = useRef(null);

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

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSavedNotice(false);

    if (budgetNum <= 0 || freeFunds <= 0) {
      setError('Saldo bersih dan dana bebas siklus harus lebih dari Rp 0.');
      return;
    }

    await db.settings.update(1, {
      cycleBudget: budgetNum,
      fixedBills: billsNum,
      savingsTarget: savingsNum,
      resetDate: resetNum,
      cycleStartDate: computeCycleStartDate(resetNum),
      workDaysPerMonth: enableTimeCost ? daysNum : 0,
      workHoursPerDay: enableTimeCost ? hoursNum : 0,
      hourlyRate,
      categoryCaps,
      paydayWalletId: paydayWalletId ? Number(paydayWalletId) : null,
    });
    setSavedNotice(true);
  }

  async function handleEnablePin(e) {
    e.preventDefault();
    if (pinInput.length < 4) {
      setSecurityMsg('PIN minimal 4 digit angka.');
      return;
    }
    const pinHash = await hashPin(pinInput);
    await db.settings.update(1, { pinHash });
    setPinInput('');
    setSecurityMsg('Kunci PIN aktif.');
  }

  async function handleToggleReminder() {
    const next = !settings.reminderEnabled;
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    await db.settings.update(1, {
      reminderEnabled: next,
      reminderTime: settings.reminderTime || '21:00',
    });
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs dark:border-white/10 dark:bg-slate-900/90"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-off-white">
            Pengaturan Siklus
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-off-white/55">
            Mulai: {settings.cycleStartDate}
          </span>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-slate-600 dark:text-off-white/75">
            Saldo Bersih Siklus / Gaji (Rp)
          </span>
          <input
            type="text"
            inputMode="numeric"
            value={cycleBudget}
            onChange={(e) => setCycleBudget(e.target.value)}
            className={INPUT_CLASS}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-off-white/80">
              <Receipt className="h-3.5 w-3.5 text-warning shrink-0" />
              <span>Alokasi Tagihan</span>
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={fixedBills}
              onChange={(e) => setFixedBills(e.target.value)}
              className={INPUT_CLASS}
            />
            <span className="block text-[10px] text-slate-400 dark:text-off-white/50">
              Dana dikunci (kos, cicilan)
            </span>
          </label>
          <label className="block space-y-1">
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-off-white/80">
              <PiggyBank className="h-3.5 w-3.5 text-safe shrink-0" />
              <span>Alokasi Tabungan</span>
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={savingsTarget}
              onChange={(e) => setSavingsTarget(e.target.value)}
              className={INPUT_CLASS}
            />
            <span className="block text-[10px] text-slate-400 dark:text-off-white/50">
              Dana disisihkan di awal
            </span>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-slate-600 dark:text-off-white/75">
            Tanggal Reset / Gajian (1–31)
          </span>
          <input
            type="number"
            min="1"
            max="31"
            value={resetDate}
            onChange={(e) => setResetDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </label>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2.5 dark:border-white/10 dark:bg-white/5">
          <label className="flex items-center justify-between cursor-pointer text-xs">
            <span className="font-medium text-slate-800 dark:text-off-white/85">
              Time-Cost Reality Check
            </span>
            <input
              type="checkbox"
              checked={enableTimeCost}
              onChange={(e) => setEnableTimeCost(e.target.checked)}
              className="h-4 w-4 accent-safe"
            />
          </label>
          {enableTimeCost && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                  Hari kerja / bulan
                </span>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={workDaysPerMonth}
                  onChange={(e) => setWorkDaysPerMonth(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                  Jam kerja / hari
                </span>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={workHoursPerDay}
                  onChange={(e) => setWorkHoursPerDay(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
                />
              </label>
              <p className="col-span-2 text-[11px] text-slate-500 dark:text-off-white/60">
                Tarif waktu:{' '}
                <strong className="text-slate-900 dark:text-off-white">
                  {formatIDR(hourlyRate)}/jam
                </strong>
              </p>
            </div>
          )}
        </div>

        {wallets.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2.5 dark:border-white/10 dark:bg-white/5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-800 dark:text-off-white/85">
                Dompet Tujuan Gajian Otomatis
              </span>
              <select
                value={paydayWalletId}
                onChange={(e) => setPaydayWalletId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <span className="block text-[10px] text-slate-500 dark:text-off-white/55">
                Tiap tanggal gajian, dana bersih ({formatIDR(Math.max(0, freeFunds))}) otomatis masuk ke dompet ini.
              </span>
            </label>

            {settings.lastPaydayCreditedCycle !== settings.cycleStartDate && freeFunds > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const updated = {
                    ...settings,
                    cycleBudget: budgetNum,
                    fixedBills: billsNum,
                    savingsTarget: savingsNum,
                    paydayWalletId: paydayWalletId ? Number(paydayWalletId) : null,
                  };
                  const ok = await creditPaydayToWallet(updated, settings.cycleStartDate);
                  if (ok) setPaydayMsg('Dana bersih siklus berhasil ditambahkan ke dompet!');
                }}
                className="w-full rounded-xl bg-safe/15 py-2 text-xs font-semibold text-emerald-700 hover:bg-safe/25 dark:text-safe"
              >
                Masukkan Gaji Siklus Ini ke Dompet Sekarang
              </button>
            )}
            {paydayMsg && <p className="text-[11px] text-safe">{paydayMsg}</p>}
          </div>
        )}

        <div className="flex items-center justify-between text-xs px-1">
          <span className="text-slate-500 dark:text-off-white/65">Dana Bebas Siklus</span>
          <span
            className={`font-bold ${
              freeFunds > 0
                ? 'text-emerald-600 dark:text-safe'
                : 'text-red-600 dark:text-overbudget'
            }`}
          >
            {formatIDR(freeFunds)}
          </span>
        </div>

        {error && (
          <p className="rounded-xl bg-overbudget/15 px-3 py-2 text-xs text-red-700 dark:text-overbudget">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-safe px-4 py-2.5 text-sm font-semibold text-slate-dark transition hover:brightness-110"
        >
          {savedNotice ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          <span>{savedNotice ? 'Pengaturan Tersimpan' : 'Simpan Perubahan'}</span>
        </button>
      </form>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-900 dark:text-off-white">
            Backup &amp; Restore Data
          </h2>
          <p className="text-xs text-slate-500 dark:text-off-white/60">
            Seluruh data tersimpan lokal di perangkatmu. Ekspor cadangan secara berkala.
          </p>
        </div>

        <div className="rounded-2xl border border-warning/35 bg-warning/10 p-3 flex items-start gap-2.5 text-[11px] text-amber-900 dark:text-off-white/80">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-warning mt-0.5" />
          <span>
            Pengguna iOS Safari disarankan rutin mengunduh backup JSON atau meng-install Spendy ke Home Screen agar data lokal tidak terhapus sistem.
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={async () => {
              setTransferError('');
              await exportBackupJson();
              setTransferMsg('Backup JSON berhasil diunduh.');
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-off-white dark:hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-safe" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              setTransferError('');
              await exportTransactionsCsv();
              setTransferMsg('File CSV berhasil diunduh.');
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-off-white dark:hover:bg-white/10"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-safe" />
            <span>Export CSV</span>
          </button>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setTransferMsg('');
              setTransferError('');
              try {
                const raw = await file.text();
                const validated = validateBackupPayload(raw);
                setPendingImport(validated);
              } catch (err) {
                setTransferError(err.message || 'Gagal membaca file backup.');
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/20 dark:bg-white/5 dark:text-off-white/85 dark:hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5 text-amber-600 dark:text-warning" />
            <span>Import Backup JSON</span>
          </button>
        </div>

        {pendingImport && (
          <div className="rounded-2xl border border-safe/40 bg-slate-100 p-3.5 space-y-3 dark:bg-slate-dark">
            <p className="text-xs text-slate-800 dark:text-off-white/85">
              Ditemukan <strong>{pendingImport.transactions.length} transaksi</strong> valid. Pilih mode pemulihan:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await importBackupData(pendingImport, 'merge');
                  setPendingImport(null);
                  setTransferMsg(`Berhasil menggabungkan ${res.added} transaksi baru.`);
                }}
                className="rounded-xl bg-safe px-3 py-2 text-xs font-semibold text-slate-dark hover:brightness-110"
              >
                Gabung (Merge)
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await importBackupData(pendingImport, 'replace');
                  setPendingImport(null);
                  setTransferMsg(`Data ditimpa dengan ${res.added} transaksi.`);
                }}
                className="rounded-xl bg-warning px-3 py-2 text-xs font-semibold text-slate-dark hover:brightness-110"
              >
                Timpa (Replace)
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="w-full text-center text-[11px] text-slate-500 hover:text-slate-900 dark:text-off-white/55 dark:hover:text-off-white"
            >
              Batal
            </button>
          </div>
        )}

        {transferMsg && (
          <p className="rounded-xl bg-safe/15 px-3 py-2 text-xs text-emerald-700 dark:text-safe">
            {transferMsg}
          </p>
        )}
        {transferError && (
          <p className="rounded-xl bg-overbudget/15 px-3 py-2 text-xs text-red-700 dark:text-overbudget">
            {transferError}
          </p>
        )}
      </section>

      {/* Batas Anggaran Kategori */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <h2 className="text-sm font-bold text-slate-900 dark:text-off-white">
          Batas Anggaran Per Kategori (Opsional)
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORIES.map((cat) => (
            <label key={cat} className="block space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-off-white/60">{cat}</span>
              <input
                type="text"
                inputMode="numeric"
                value={categoryCaps[cat] ? String(categoryCaps[cat]) : ''}
                onChange={(e) => {
                  const val = Number(e.target.value.replace(/\D/g, '')) || 0;
                  setCategoryCaps((prev) => ({ ...prev, [cat]: val }));
                }}
                placeholder="Tanpa batas"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() => db.settings.update(1, { categoryCaps })}
          className="w-full rounded-xl bg-safe/15 py-2 text-xs font-semibold text-emerald-700 hover:bg-safe/25 dark:text-safe"
        >
          Simpan Batas Kategori
        </button>
      </section>

      {/* Pengingat Harian & Kunci PIN */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-warning" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-off-white">
                Pengingat Catat Harian
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-off-white/55">
                Notifikasi lokal pukul {settings.reminderTime || '21:00'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleReminder}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              settings.reminderEnabled
                ? 'bg-safe text-slate-dark'
                : 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-off-white/75'
            }`}
          >
            {settings.reminderEnabled ? 'Aktif' : 'Nonaktif'}
          </button>
        </div>

        <hr className="border-slate-200 dark:border-white/10" />

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-safe" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-off-white">
                Kunci PIN Lokal
              </h2>
            </div>
            {settings.pinHash && (
              <button
                type="button"
                onClick={async () => {
                  await db.settings.update(1, { pinHash: null });
                  setSecurityMsg('Kunci PIN dinonaktifkan.');
                }}
                className="text-xs font-semibold text-overbudget hover:underline"
              >
                Nonaktifkan PIN
              </button>
            )}
          </div>

          <form onSubmit={handleEnablePin} className="flex gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="PIN baru (4-6 digit)"
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-safe px-4 py-2 text-xs font-semibold text-slate-dark hover:brightness-110"
            >
              {settings.pinHash ? 'Ganti' : 'Pasang'}
            </button>
          </form>
          {securityMsg && <p className="text-[11px] text-safe">{securityMsg}</p>}
        </div>
      </section>
    </div>
  );
}
