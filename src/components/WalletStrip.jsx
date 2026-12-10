import { useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Landmark,
  Plus,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { db } from '../db/database.js';
import { formatIDR } from '../utils/budgetEngine.js';

const WALLET_TYPE_META = {
  cash: { Icon: Banknote, badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  bank: { Icon: Landmark, badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-400' },
  ewallet: { Icon: Smartphone, badge: 'bg-violet-500/15 text-violet-600 dark:text-violet-400' },
};

export default function WalletStrip({ wallets = [], isPrivacyMode = false }) {
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | 'transfer' | 'income' | null
  const [selectedWallet, setSelectedWallet] = useState(null);

  const [name, setName] = useState('');
  const [type, setType] = useState('bank');
  const [balanceInput, setBalanceInput] = useState('');

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [incomeWalletId, setIncomeWalletId] = useState('');
  const [incomeTitle, setIncomeTitle] = useState('');
  const [incomeAmount, setIncomeAmount] = useState('');
  const [error, setError] = useState('');

  function displayMoney(val) {
    return isPrivacyMode ? 'Rp ••••••' : formatIDR(val);
  }

  function openAdd() {
    setName('');
    setType('bank');
    setBalanceInput('');
    setError('');
    setModalMode('add');
  }

  function openEdit(wallet) {
    setSelectedWallet(wallet);
    setName(wallet.name);
    setType(wallet.type || 'cash');
    setBalanceInput(String(wallet.initialBalance || 0));
    setError('');
    setModalMode('edit');
  }

  function openTransfer() {
    if (wallets.length < 2) return;
    setFromId(String(wallets[0].id));
    setToId(String(wallets[1].id));
    setTransferAmount('');
    setError('');
    setModalMode('transfer');
  }

  function openIncome() {
    if (!wallets.length) return;
    setIncomeWalletId(String(wallets[0].id));
    setIncomeTitle('');
    setIncomeAmount('');
    setError('');
    setModalMode('income');
  }

  async function handleAddIncome(e) {
    e.preventDefault();
    setError('');
    const targetId = Number(incomeWalletId);
    const amount = Number(String(incomeAmount).replace(/\D/g, '')) || 0;
    if (!targetId || amount <= 0) {
      setError('Pilih dompet dan masukkan nominal uang masuk.');
      return;
    }
    const title = incomeTitle.trim() || 'Tambah Saldo Manual';
    await db.transactions.add({
      rawText: `+${amount} ${title}`,
      title,
      amount,
      category: 'Pemasukan',
      type: 'income',
      walletId: targetId,
      createdAt: new Date().toISOString(),
    });
    setModalMode(null);
  }

  async function handleSaveWallet(e) {
    e.preventDefault();
    setError('');
    const trimmed = name.trim();
    const numericBalance = Number(String(balanceInput).replace(/\D/g, '')) || 0;

    if (!trimmed) {
      setError('Nama dompet wajib diisi.');
      return;
    }

    if (modalMode === 'add') {
      await db.wallets.add({
        name: trimmed,
        type,
        initialBalance: numericBalance,
        color: type === 'cash' ? 'emerald' : type === 'bank' ? 'sky' : 'violet',
      });
    } else if (modalMode === 'edit' && selectedWallet) {
      await db.wallets.update(selectedWallet.id, {
        name: trimmed,
        type,
        initialBalance: numericBalance,
      });
    }
    setModalMode(null);
  }

  async function handleTransfer(e) {
    e.preventDefault();
    setError('');
    const src = Number(fromId);
    const dst = Number(toId);
    const amount = Number(String(transferAmount).replace(/\D/g, '')) || 0;

    if (!src || !dst || src === dst) {
      setError('Pilih dompet asal dan tujuan yang berbeda.');
      return;
    }
    if (amount <= 0) {
      setError('Nominal pindah saldo harus lebih dari Rp 0.');
      return;
    }

    const srcName = wallets.find((w) => w.id === src)?.name || 'Dompet';
    const dstName = wallets.find((w) => w.id === dst)?.name || 'Dompet';

    await db.transactions.add({
      rawText: `Pindah saldo ${srcName} -> ${dstName} ${amount}`,
      title: `${srcName} → ${dstName}`,
      amount,
      category: 'Transfer',
      type: 'transfer',
      walletId: src,
      targetWalletId: dst,
      createdAt: new Date().toISOString(),
    });
    setModalMode(null);
  }

  const totalWalletBalance = wallets.reduce((sum, w) => sum + (w.balance || 0), 0);

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-off-white/75">
          <Wallet className="h-3.5 w-3.5 text-safe" />
          <span>Dompet</span>
          <span className="text-[11px] font-bold tabular-nums text-slate-900 dark:text-off-white">
            ({displayMoney(totalWalletBalance)})
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {wallets.length > 0 && (
            <button
              type="button"
              onClick={openIncome}
              className="inline-flex items-center gap-1 rounded-full bg-safe/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-safe/25 dark:text-safe"
            >
              <Plus className="h-3 w-3" />
              <span>Uang Masuk</span>
            </button>
          )}
          {wallets.length >= 2 && (
            <button
              type="button"
              onClick={openTransfer}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-safe dark:border-white/10 dark:bg-white/5 dark:text-off-white/80"
            >
              <ArrowLeftRight className="h-3 w-3 text-safe" />
              <span>Pindah</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-safe dark:border-white/10 dark:bg-white/5 dark:text-off-white/80"
          >
            <Plus className="h-3 w-3" />
            <span>Dompet</span>
          </button>
        </div>
      </div>

      <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
        {wallets.map((wallet) => {
          const meta = WALLET_TYPE_META[wallet.type] || WALLET_TYPE_META.cash;
          const WalletIcon = meta.Icon;
          return (
            <button
              key={wallet.id}
              type="button"
              onClick={() => openEdit(wallet)}
              className="min-w-[140px] shrink-0 rounded-2xl border border-slate-200/90 bg-white p-3 text-left shadow-xs transition active:scale-[0.98] hover:border-safe/50 dark:border-white/10 dark:bg-slate-900/90"
            >
              <div className="flex items-center justify-between gap-2">
                <div className={`flex h-7 w-7 items-center justify-center rounded-xl ${meta.badge}`}>
                  <WalletIcon className="h-3.5 w-3.5" />
                </div>
                <span className="text-[10px] text-slate-400 dark:text-off-white/40">
                  Ubah saldo
                </span>
              </div>
              <p className="mt-2 truncate text-xs font-medium text-slate-600 dark:text-off-white/70">
                {wallet.name}
              </p>
              <p
                className={`mt-0.5 text-sm font-bold tabular-nums ${
                  wallet.balance < 0
                    ? 'text-overbudget'
                    : 'text-slate-900 dark:text-off-white'
                }`}
              >
                {displayMoney(wallet.balance)}
              </p>
            </button>
          );
        })}
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 dark:border-white/10 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-off-white">
                {modalMode === 'add'
                  ? 'Tambah Dompet Baru'
                  : modalMode === 'edit'
                    ? `Edit Dompet: ${selectedWallet?.name}`
                    : modalMode === 'income'
                      ? 'Tambah Uang Masuk Manual'
                      : 'Pindah Saldo Antar Dompet'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalMode === 'income' ? (
              <form onSubmit={handleAddIncome} className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                    Masuk ke Dompet
                  </span>
                  <select
                    value={incomeWalletId}
                    onChange={(e) => setIncomeWalletId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                    Nominal Uang Masuk (Rp)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={incomeAmount}
                    onChange={(e) => setIncomeAmount(e.target.value)}
                    placeholder="200000"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                    Keterangan (Opsional)
                  </span>
                  <input
                    type="text"
                    value={incomeTitle}
                    onChange={(e) => setIncomeTitle(e.target.value)}
                    placeholder="Misal: Bonus, Freelance, Transferan"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
                  />
                </label>

                {error && <p className="text-xs text-overbudget">{error}</p>}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-safe py-2.5 text-xs font-semibold text-slate-dark hover:brightness-110"
                >
                  Tambahkan ke Dompet
                </button>
              </form>
            ) : modalMode === 'transfer' ? (
              <form onSubmit={handleTransfer} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-off-white/60">Dari</span>
                    <select
                      value={fromId}
                      onChange={(e) => setFromId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-off-white/60">Ke</span>
                    <select
                      value={toId}
                      onChange={(e) => setToId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                    Nominal Transfer / Top-Up (Rp)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder="100000"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
                  />
                </label>

                {error && <p className="text-xs text-overbudget">{error}</p>}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-safe py-2.5 text-xs font-semibold text-slate-dark hover:brightness-110"
                >
                  Pindahkan Saldo
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveWallet} className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                    Nama Dompet
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Misal: BCA, GoPay, Tunai"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-off-white/60">Tipe</span>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-slate-dark dark:text-off-white"
                  >
                    <option value="cash">Tunai (Cash)</option>
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">Dompet Digital (E-Wallet)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-off-white/60">
                    Saldo Awal Dompet (Rp)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(e.target.value)}
                    placeholder="500000"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
                  />
                  <span className="block text-[10px] text-slate-400 dark:text-off-white/45">
                    Saldo awal sebelum transaksi tercatat
                  </span>
                </label>

                {error && <p className="text-xs text-overbudget">{error}</p>}

                <div className="flex gap-2">
                  {modalMode === 'edit' && wallets.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await db.wallets.delete(selectedWallet.id);
                        setModalMode(null);
                      }}
                      className="rounded-xl border border-overbudget/30 px-3 py-2.5 text-xs font-semibold text-overbudget hover:bg-overbudget/10"
                    >
                      Hapus
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-safe py-2.5 text-xs font-semibold text-slate-dark hover:brightness-110"
                  >
                    Simpan Dompet
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

