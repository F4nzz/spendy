import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Trash2,
  Users,
} from 'lucide-react';
import { db } from '../db/database.js';
import { calculateSplitBill, formatIDR } from '../utils/budgetEngine.js';
import { CATEGORIES } from '../utils/smartParser.js';

export default function PlannerTab({
  bills = [],
  recurring = [],
  goals = [],
  wallets = [],
  cycleStartDate,
}) {
  // 1. Bills state
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');

  // 2. Recurring state
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDay, setRecDay] = useState('1');
  const [recCategory, setRecCategory] = useState('Hiburan');

  // 3. Goals state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  // 4. Split bill state
  const [splitTitle, setSplitTitle] = useState('Patungan Nongkrong');
  const [splitSubtotal, setSplitSubtotal] = useState('');
  const [splitTax, setSplitTax] = useState('10');
  const [splitPeople, setSplitPeople] = useState('2');
  const [splitSaved, setSplitSaved] = useState(false);

  const splitResult = calculateSplitBill(
    Number(String(splitSubtotal).replace(/\D/g, '')) || 0,
    Number(splitTax) || 0,
    Number(splitPeople) || 1,
  );

  async function addBill(e) {
    e.preventDefault();
    const amount = Number(String(billAmount).replace(/\D/g, '')) || 0;
    if (!billTitle.trim() || amount <= 0) return;
    await db.bills.add({
      title: billTitle.trim(),
      amount,
      isPaid: false,
      cycleStartDate,
    });
    setBillTitle('');
    setBillAmount('');
  }

  async function addRecurring(e) {
    e.preventDefault();
    const amount = Number(String(recAmount).replace(/\D/g, '')) || 0;
    const dayOfMonth = Math.min(31, Math.max(1, Number(recDay) || 1));
    if (!recTitle.trim() || amount <= 0) return;
    await db.recurring.add({
      title: recTitle.trim(),
      amount,
      category: recCategory,
      walletId: wallets[0]?.id ?? null,
      dayOfMonth,
      lastProcessedCycle: '',
    });
    setRecTitle('');
    setRecAmount('');
  }

  async function addGoal(e) {
    e.preventDefault();
    const targetAmount = Number(String(goalTarget).replace(/\D/g, '')) || 0;
    if (!goalTitle.trim() || targetAmount <= 0) return;
    await db.goals.add({
      title: goalTitle.trim(),
      targetAmount,
      savedAmount: 0,
    });
    setGoalTitle('');
    setGoalTarget('');
  }

  async function saveSplitShare() {
    if (splitResult.perPerson <= 0) return;
    await db.transactions.add({
      rawText: `${splitTitle.trim() || 'Split Bill'} ${splitResult.perPerson}`,
      title: splitTitle.trim() || 'Split Bill',
      amount: splitResult.perPerson,
      category: 'Makan & Minum',
      type: 'expense',
      walletId: wallets[0]?.id ?? null,
      createdAt: new Date().toISOString(),
    });
    setSplitSubtotal('');
    setSplitSaved(true);
    setTimeout(() => setSplitSaved(false), 2500);
  }

  const paidBillsCount = bills.filter((b) => b.isPaid).length;

  return (
    <div className="space-y-4">
      {/* 1. Checklist Tagihan Wajib */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-warning" />
            <h2 className="text-sm font-bold">Checklist Tagihan Wajib</h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-off-white/55">
            {paidBillsCount}/{bills.length} lunas
          </span>
        </div>

        <form onSubmit={addBill} className="flex gap-2">
          <input
            type="text"
            value={billTitle}
            onChange={(e) => setBillTitle(e.target.value)}
            placeholder="Kos / WiFi"
            className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
          />
          <input
            type="text"
            inputMode="numeric"
            value={billAmount}
            onChange={(e) => setBillAmount(e.target.value)}
            placeholder="Nominal"
            className="w-24 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
          />
          <button
            type="submit"
            aria-label="Tambah tagihan"
            className="rounded-xl bg-safe px-3 text-slate-dark hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        {bills.length > 0 && (
          <ul className="space-y-2">
            {bills.map((bill) => (
              <li
                key={bill.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
              >
                <button
                  type="button"
                  onClick={() => db.bills.update(bill.id, { isPaid: !bill.isPaid })}
                  className="flex items-center gap-2 min-w-0 text-left"
                >
                  {bill.isPaid ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-safe" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span
                    className={`truncate font-medium ${
                      bill.isPaid ? 'line-through opacity-55' : ''
                    }`}
                  >
                    {bill.title}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold tabular-nums">{formatIDR(bill.amount)}</span>
                  <button
                    type="button"
                    onClick={() => db.bills.delete(bill.id)}
                    className="text-slate-400 hover:text-overbudget"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Langganan & Transaksi Berulang */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center gap-2">
          <Repeat className="h-4 w-4 text-sky-500" />
          <h2 className="text-sm font-bold">Langganan Otomatis</h2>
        </div>

        <form onSubmit={addRecurring} className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={recTitle}
            onChange={(e) => setRecTitle(e.target.value)}
            placeholder="Spotify / Netflix"
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
          />
          <input
            type="text"
            inputMode="numeric"
            value={recAmount}
            onChange={(e) => setRecAmount(e.target.value)}
            placeholder="Nominal"
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
          />
          <select
            value={recCategory}
            onChange={(e) => setRecCategory(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              max="31"
              value={recDay}
              onChange={(e) => setRecDay(e.target.value)}
              aria-label="Tanggal tagih"
              placeholder="Tgl"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
            />
            <button
              type="submit"
              aria-label="Tambah langganan"
              className="rounded-xl bg-safe px-3 text-slate-dark hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </form>

        {recurring.length > 0 && (
          <ul className="space-y-2">
            {recurring.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-off-white/55">
                    Tiap tgl {item.dayOfMonth} • {item.category}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold tabular-nums">{formatIDR(item.amount)}</span>
                  <button
                    type="button"
                    onClick={() => db.recurring.delete(item.id)}
                    className="text-slate-400 hover:text-overbudget"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Celengan Target (Sinking Fund) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center gap-2">
          <PiggyBank className="h-4 w-4 text-safe" />
          <h2 className="text-sm font-bold">Celengan Target (Wishlist)</h2>
        </div>

        <form onSubmit={addGoal} className="flex gap-2">
          <input
            type="text"
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Dana Darurat / TWS"
            className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
          />
          <input
            type="text"
            inputMode="numeric"
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            placeholder="Target Rp"
            className="w-28 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
          />
          <button
            type="submit"
            aria-label="Tambah target"
            className="rounded-xl bg-safe px-3 text-slate-dark hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        {goals.length > 0 && (
          <ul className="space-y-3">
            {goals.map((goal) => {
              const pct = Math.min(
                100,
                Math.round(((goal.savedAmount || 0) / Math.max(1, goal.targetAmount)) * 100),
              );
              return (
                <li
                  key={goal.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3 space-y-2 dark:border-white/10 dark:bg-white/5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{goal.title}</span>
                    <button
                      type="button"
                      onClick={() => db.goals.delete(goal.id)}
                      className="text-slate-400 hover:text-overbudget"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-safe transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-off-white/60">
                    <span className="tabular-nums">
                      {formatIDR(goal.savedAmount)} / {formatIDR(goal.targetAmount)} ({pct}%)
                    </span>
                    <div className="flex gap-1">
                      {[25000, 50000].map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          onClick={() =>
                            db.goals.update(goal.id, {
                              savedAmount: (goal.savedAmount || 0) + inc,
                            })
                          }
                          className="rounded-lg bg-safe/15 px-2 py-0.5 font-semibold text-emerald-700 hover:bg-safe/25 dark:text-safe"
                        >
                          +{inc / 1000}rb
                        </button>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 4. Split Bill Cepat */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs dark:border-white/10 dark:bg-slate-900/90">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-500" />
          <h2 className="text-sm font-bold">Split Bill Cepat</h2>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="col-span-2 block space-y-1">
            <span className="text-[11px] text-slate-500 dark:text-off-white/55">
              Nama acara / patungan
            </span>
            <input
              type="text"
              value={splitTitle}
              onChange={(e) => setSplitTitle(e.target.value)}
              placeholder="Patungan Nongkrong"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-500 dark:text-off-white/55">
              Total struk (Rp)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={splitSubtotal}
              onChange={(e) => setSplitSubtotal(e.target.value)}
              placeholder="150000"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
            />
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-off-white/55">
                Pajak %
              </span>
              <input
                type="number"
                min="0"
                max="50"
                value={splitTax}
                onChange={(e) => setSplitTax(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-off-white/55">
                Orang
              </span>
              <input
                type="number"
                min="1"
                max="50"
                value={splitPeople}
                onChange={(e) => setSplitPeople(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
              />
            </label>
          </div>
        </div>

        {splitResult.perPerson > 0 && (
          <div className="flex items-center justify-between rounded-2xl bg-slate-100 px-3.5 py-2.5 text-xs dark:bg-white/5">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-off-white/60">
                Bagianmu ({splitResult.people} org)
              </p>
              <p className="font-bold tabular-nums text-emerald-600 dark:text-safe">
                {formatIDR(splitResult.perPerson)}
              </p>
            </div>
            <button
              type="button"
              onClick={saveSplitShare}
              className="rounded-xl bg-safe px-3 py-2 font-semibold text-slate-dark hover:brightness-110"
            >
              {splitSaved ? 'Tercatat!' : 'Catat Bagianku'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

