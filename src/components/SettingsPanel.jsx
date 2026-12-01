import { useRef, useState } from 'react';
import { Check, Download, FileSpreadsheet, Save, ShieldAlert, Upload } from 'lucide-react';
import { computeCycleStartDate, db } from '../db/database.js';
import { formatIDR } from '../utils/budgetEngine.js';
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

export default function SettingsPanel({ settings }) {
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
    });
    setSavedNotice(true);
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-white/10 bg-slate-900/90 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Pengaturan Siklus</h2>
          <span className="text-[11px] text-off-white/55">
            Mulai: {settings.cycleStartDate}
          </span>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-off-white/75">Saldo Bersih Siklus (Rp)</span>
          <input
            type="text"
            inputMode="numeric"
            value={cycleBudget}
            onChange={(e) => setCycleBudget(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-off-white outline-none focus:border-safe"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-off-white/75">Tagihan Wajib (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={fixedBills}
              onChange={(e) => setFixedBills(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-off-white outline-none focus:border-safe"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-off-white/75">Target Tabungan (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={savingsTarget}
              onChange={(e) => setSavingsTarget(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-off-white outline-none focus:border-safe"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-off-white/75">Tanggal Reset / Gajian (1–31)</span>
          <input
            type="number"
            min="1"
            max="31"
            value={resetDate}
            onChange={(e) => setResetDate(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-off-white outline-none focus:border-safe"
          />
        </label>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-2.5">
          <label className="flex items-center justify-between cursor-pointer text-xs">
            <span className="font-medium text-off-white/85">Time-Cost Reality Check</span>
            <input
              type="checkbox"
              checked={enableTimeCost}
              onChange={(e) => setEnableTimeCost(e.target.checked)}
              className="h-4 w-4 accent-safe"
            />
          </label>
          {enableTimeCost && (
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min="1"
                max="31"
                value={workDaysPerMonth}
                onChange={(e) => setWorkDaysPerMonth(e.target.value)}
                aria-label="Hari kerja per bulan"
                className="rounded-lg border border-white/15 bg-slate-dark px-2.5 py-1.5 text-xs text-off-white outline-none focus:border-safe"
              />
              <input
                type="number"
                min="1"
                max="24"
                value={workHoursPerDay}
                onChange={(e) => setWorkHoursPerDay(e.target.value)}
                aria-label="Jam kerja per hari"
                className="rounded-lg border border-white/15 bg-slate-dark px-2.5 py-1.5 text-xs text-off-white outline-none focus:border-safe"
              />
              <p className="col-span-2 text-[11px] text-off-white/60">
                Tarif waktu: <strong className="text-off-white">{formatIDR(hourlyRate)}/jam</strong>
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-xs px-1">
          <span className="text-off-white/65">Dana Bebas Siklus</span>
          <span className={`font-bold ${freeFunds > 0 ? 'text-safe' : 'text-overbudget'}`}>
            {formatIDR(freeFunds)}
          </span>
        </div>

        {error && (
          <p className="rounded-xl bg-overbudget/15 px-3 py-2 text-xs text-overbudget">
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

      <section className="rounded-3xl border border-white/10 bg-slate-900/90 p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold">Backup &amp; Restore Data</h2>
          <p className="text-xs text-off-white/60">
            Seluruh data tersimpan lokal di perangkatmu. Ekspor cadangan secara berkala.
          </p>
        </div>

        <div className="rounded-2xl border border-warning/30 bg-warning/10 p-3 flex items-start gap-2.5 text-[11px] text-off-white/80">
          <ShieldAlert className="h-4 w-4 shrink-0 text-warning mt-0.5" />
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
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-off-white hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5 text-safe" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              setTransferError('');
              await exportTransactionsCsv();
              setTransferMsg('File CSV berhasil diunduh.');
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-off-white hover:bg-white/10"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-safe" />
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
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-off-white/85 hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5 text-warning" />
            <span>Import Backup JSON</span>
          </button>
        </div>

        {pendingImport && (
          <div className="rounded-2xl border border-safe/40 bg-slate-dark p-3.5 space-y-3">
            <p className="text-xs text-off-white/85">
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
              className="w-full text-center text-[11px] text-off-white/55 hover:text-off-white"
            >
              Batal
            </button>
          </div>
        )}

        {transferMsg && (
          <p className="rounded-xl bg-safe/15 px-3 py-2 text-xs text-safe">
            {transferMsg}
          </p>
        )}
        {transferError && (
          <p className="rounded-xl bg-overbudget/15 px-3 py-2 text-xs text-overbudget">
            {transferError}
          </p>
        )}
      </section>
    </div>
  );
}

