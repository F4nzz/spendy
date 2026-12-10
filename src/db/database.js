import Dexie from 'dexie';

export const db = new Dexie('SpendyDB');

db.version(1).stores({
  settings: 'id',
  transactions: '++id, category, type, createdAt',
});

db.version(2).stores({
  settings: 'id',
  transactions: '++id, category, type, walletId, createdAt',
  wallets: '++id, name, type',
});

db.version(3).stores({
  settings: 'id',
  transactions: '++id, category, type, walletId, createdAt',
  wallets: '++id, name, type',
  bills: '++id, title, isPaid, cycleStartDate',
  recurring: '++id, title, dayOfMonth, lastProcessedCycle',
  goals: '++id, title',
});

const DEFAULT_WALLETS = [
  { name: 'Tunai', type: 'cash', initialBalance: 0, color: 'emerald' },
  { name: 'Bank', type: 'bank', initialBalance: 0, color: 'sky' },
  { name: 'E-Wallet', type: 'ewallet', initialBalance: 0, color: 'violet' },
];

/**
 * Memastikan dompet bawaan tersedia saat pertama kali menggunakan fitur dompet.
 */
export async function ensureDefaultWallets() {
  const count = await db.wallets.count();
  if (count === 0) {
    await db.wallets.bulkAdd(DEFAULT_WALLETS);
  }
}

/**
 * Memastikan pengaturan awal tersedia agar aplikasi langsung masuk ke Dashboard tanpa onboarding wajib.
 */
export async function ensureDefaultSettings() {
  const existing = await db.settings.get(1);
  if (!existing) {
    const resetDate = 31;
    await db.settings.put({
      id: 1,
      cycleBudget: 0,
      fixedBills: 0,
      savingsTarget: 0,
      resetDate,
      cycleStartDate: computeCycleStartDate(resetDate),
      workDaysPerMonth: 22,
      workHoursPerDay: 8,
      hourlyRate: 0,
      currency: 'IDR',
    });
  }
}

/**
 * Menambahkan dana bersih gaji siklus ke dompet tujuan secara otomatis saat siklus baru dimulai.
 * @param {object} settings
 * @param {string} cycleStartDate
 */
export async function creditPaydayToWallet(settings, cycleStartDate) {
  if (!settings || settings.lastPaydayCreditedCycle === cycleStartDate) return false;

  const netPayday = Math.max(
    0,
    (settings.cycleBudget || 0) - (settings.fixedBills || 0) - (settings.savingsTarget || 0),
  );
  if (netPayday <= 0) return false;

  const wallets = await db.wallets.toArray();
  const targetWallet =
    wallets.find((w) => w.id === settings.paydayWalletId) ||
    wallets.find((w) => w.type === 'bank') ||
    wallets[0];

  if (!targetWallet) return false;

  await db.transaction('rw', db.transactions, db.settings, async () => {
    await db.transactions.add({
      rawText: `+${netPayday} Gaji Siklus (${targetWallet.name})`,
      title: 'Gaji Siklus Baru',
      amount: netPayday,
      category: 'Pemasukan',
      type: 'income',
      walletId: targetWallet.id,
      createdAt: new Date().toISOString(),
    });
    await db.settings.update(1, {
      lastPaydayCreditedCycle: cycleStartDate,
      paydayWalletId: targetWallet.id,
    });
  });

  return true;
}

/**
 * Memproses transaksi berulang yang jatuh tempo pada siklus berjalan.
 * @param {string} cycleStartDate
 * @param {Date} [now]
 */
export async function processDueRecurringTransactions(cycleStartDate, now = new Date()) {
  const items = await db.recurring.toArray();
  const todayDay = now.getDate();

  for (const item of items) {
    if (item.lastProcessedCycle === cycleStartDate) continue;
    if (todayDay < (item.dayOfMonth || 1)) continue;

    await db.transaction('rw', db.transactions, db.recurring, async () => {
      await db.transactions.add({
        rawText: `${item.title} ${item.amount} (otomatis)`,
        title: item.title,
        amount: item.amount,
        category: item.category || 'Lainnya',
        type: 'expense',
        walletId: item.walletId ?? null,
        createdAt: new Date().toISOString(),
      });
      await db.recurring.update(item.id, { lastProcessedCycle: cycleStartDate });
    });
  }
}

/**
 * Meminta izin penyimpanan persisten agar IndexedDB tidak mudah dibersihkan browser.
 * @returns {Promise<boolean>}
 */
export async function ensurePersistentStorage() {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Abaikan jika browser membatasi API storage.persist
  }
  return false;
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function clampDayInMonth(year, monthIndex, targetDay) {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return Math.min(Math.max(1, targetDay), lastDay);
}

/**
 * Menghitung tanggal mulai siklus aktif (YYYY-MM-DD) berdasarkan tanggal reset bulanan.
 * @param {number} resetDate
 * @param {Date} [now]
 * @returns {string}
 */
export function computeCycleStartDate(resetDate, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const currentMonthResetDay = clampDayInMonth(year, month, resetDate);

  if (now.getDate() >= currentMonthResetDay) {
    return formatLocalDate(new Date(year, month, currentMonthResetDay));
  }

  const prevMonthDate = new Date(year, month - 1, 1);
  const prevResetDay = clampDayInMonth(
    prevMonthDate.getFullYear(),
    prevMonthDate.getMonth(),
    resetDate,
  );
  return formatLocalDate(
    new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), prevResetDay),
  );
}
