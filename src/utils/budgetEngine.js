/**
 * Format angka menjadi mata uang Rupiah (IDR).
 * @param {number} value
 * @returns {string}
 */
export function formatIDR(value) {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Mengonversi Date atau ISO string menjadi kunci tanggal lokal YYYY-MM-DD.
 * @param {Date|string} dateInput
 * @returns {string}
 */
export function toLocalDateKey(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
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
 * Menghitung sisa hari dalam siklus berjalan menuju tanggal reset berikutnya (inklusif hari ini).
 * @param {number} resetDate
 * @param {Date} [now]
 * @returns {number}
 */
export function getRemainingDaysInCycle(resetDate, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDay = now.getDate();
  const clampedThisMonth = clampDayInMonth(year, month, resetDate);

  let nextResetYear = year;
  let nextResetMonth = month;
  let nextResetDay = clampedThisMonth;

  if (todayDay >= clampedThisMonth) {
    const nextMonthDate = new Date(year, month + 1, 1);
    nextResetYear = nextMonthDate.getFullYear();
    nextResetMonth = nextMonthDate.getMonth();
    nextResetDay = clampDayInMonth(nextResetYear, nextResetMonth, resetDate);
  }

  const todayUtc = Date.UTC(year, month, todayDay);
  const nextResetUtc = Date.UTC(nextResetYear, nextResetMonth, nextResetDay);
  const diffDays = Math.round((nextResetUtc - todayUtc) / 86_400_000);

  return Math.max(1, diffDays);
}

/**
 * Menghitung ringkasan Safe-to-Spend harian, pemasukan tambahan, dan status anggaran.
 * Transaksi bertipe 'transfer' antar dompet tidak memengaruhi pengeluaran.
 * @param {object} settings
 * @param {Array<object>} [transactions]
 * @param {Date} [now]
 * @param {number|null} [totalWalletBalance]
 */
export function calculateBudgetSummary(
  settings,
  transactions = [],
  now = new Date(),
  totalWalletBalance = null,
) {
  const initialFreeFunds = Math.max(
    0,
    (settings.cycleBudget || 0) - (settings.fixedBills || 0) - (settings.savingsTarget || 0),
  );
  const todayKey = toLocalDateKey(now);
  const cycleStart = settings.cycleStartDate || todayKey;

  let spentBeforeToday = 0;
  let spentToday = 0;
  let incomeBeforeToday = 0;
  let incomeToday = 0;

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const txKey = toLocalDateKey(tx.createdAt);
    if (txKey < cycleStart) continue;

    const amount = tx.amount || 0;
    if (tx.type === 'income') {
      if (txKey < todayKey) incomeBeforeToday += amount;
      else if (txKey === todayKey) incomeToday += amount;
    } else {
      if (txKey < todayKey) spentBeforeToday += amount;
      else if (txKey === todayKey) spentToday += amount;
    }
  }

  const remainingDays = getRemainingDaysInCycle(settings.resetDate || 1, now);
  const useRealWallet = totalWalletBalance !== null && settings.useWalletAsBudget !== false;

  const availableBeforeToday = initialFreeFunds + incomeBeforeToday - spentBeforeToday;
  const todayInitialLimit = useRealWallet
    ? Math.round((totalWalletBalance + spentToday) / remainingDays)
    : Math.round((availableBeforeToday + incomeToday) / remainingDays);
  const todayRemaining = todayInitialLimit - spentToday;
  const totalIncome = incomeBeforeToday + incomeToday;
  const totalSpent = spentBeforeToday + spentToday;
  const totalRemaining = useRealWallet
    ? totalWalletBalance
    : initialFreeFunds + totalIncome - totalSpent;

  let status = 'safe';
  let microcopy = 'Aman banget! Hari ini masih bisa jajan';

  if (useRealWallet && totalWalletBalance === 0 && spentToday === 0) {
    status = 'empty';
    microcopy = 'Saldo dompet masih Rp 0. Isi saldo dompetmu di bawah untuk mulai!';
  } else if (todayRemaining < 0 || todayInitialLimit <= 0) {
    status = 'overbudget';
    microcopy = 'Waduh, jajan hari ini kelewat batas. Jatah besok otomatis disesuaikan ya!';
  } else if (todayRemaining / todayInitialLimit < 0.2) {
    status = 'warning';
    microcopy = 'Rem dikit, sisa jatah hari ini tinggal';
  }

  const todayProgressPct = todayInitialLimit > 0
    ? Math.max(0, Math.min(100, Math.round((todayRemaining / todayInitialLimit) * 100)))
    : 0;

  return {
    initialFreeFunds,
    spentBeforeToday,
    spentToday,
    totalIncome,
    totalSpent,
    totalRemaining,
    remainingDays,
    todayInitialLimit,
    todayRemaining,
    todayProgressPct,
    status,
    microcopy,
  };
}

/**
 * Menghitung streak hari berturut-turut tanpa melebihi batas Safe-to-Spend harian.
 * @param {object} settings
 * @param {Array<object>} [transactions]
 * @param {Date} [now]
 * @param {number|null} [totalWalletBalance]
 * @returns {number}
 */
export function calculateAntiBoncosStreak(
  settings,
  transactions = [],
  now = new Date(),
  totalWalletBalance = null,
) {
  const cycleStart = settings.cycleStartDate || toLocalDateKey(now);

  const spentByDay = new Map();
  const incomeByDay = new Map();
  let totalCycleSpent = 0;
  let totalCycleIncome = 0;

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const key = toLocalDateKey(tx.createdAt);
    if (key < cycleStart) continue;
    const amount = tx.amount || 0;
    if (tx.type === 'income') {
      incomeByDay.set(key, (incomeByDay.get(key) || 0) + amount);
      totalCycleIncome += amount;
    } else {
      spentByDay.set(key, (spentByDay.get(key) || 0) + amount);
      totalCycleSpent += amount;
    }
  }

  const initialFreeFunds =
    totalWalletBalance !== null && settings.useWalletAsBudget !== false
      ? Math.max(0, totalWalletBalance + totalCycleSpent - totalCycleIncome)
      : Math.max(
          0,
          (settings.cycleBudget || 0) - (settings.fixedBills || 0) - (settings.savingsTarget || 0),
        );

  const [sy, sm, sd] = cycleStart.split('-').map(Number);
  const startDate = new Date(sy, sm - 1, sd);
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (startDate > todayDate) return 0;

  let streak = 0;
  let runningFunds = initialFreeFunds;
  const cursor = new Date(startDate);

  while (cursor <= todayDate) {
    const key = toLocalDateKey(cursor);
    const daysLeft = getRemainingDaysInCycle(settings.resetDate || 1, cursor);
    const dayIncome = incomeByDay.get(key) || 0;
    const daySpent = spentByDay.get(key) || 0;
    const dayLimit = Math.round((runningFunds + dayIncome) / daysLeft);

    if (dayLimit > 0 && daySpent <= dayLimit) {
      streak += 1;
    } else {
      streak = 0;
    }

    runningFunds = runningFunds + dayIncome - daySpent;
    cursor.setDate(cursor.getDate() + 1);
  }

  return streak;
}

/**
 * Menghitung saldo terkini setiap dompet berdasarkan saldo awal dan riwayat transaksi.
 * @param {Array<object>} wallets
 * @param {Array<object>} transactions
 */
export function calculateWalletBalances(wallets = [], transactions = []) {
  const balanceMap = new Map();
  for (const w of wallets) {
    balanceMap.set(w.id, w.initialBalance || 0);
  }

  for (const tx of transactions) {
    const amount = tx.amount || 0;
    if (tx.type === 'transfer') {
      if (tx.walletId && balanceMap.has(tx.walletId)) {
        balanceMap.set(tx.walletId, balanceMap.get(tx.walletId) - amount);
      }
      if (tx.targetWalletId && balanceMap.has(tx.targetWalletId)) {
        balanceMap.set(tx.targetWalletId, balanceMap.get(tx.targetWalletId) + amount);
      }
    } else if (tx.type === 'income') {
      if (tx.walletId && balanceMap.has(tx.walletId)) {
        balanceMap.set(tx.walletId, balanceMap.get(tx.walletId) + amount);
      }
    } else {
      if (tx.walletId && balanceMap.has(tx.walletId)) {
        balanceMap.set(tx.walletId, balanceMap.get(tx.walletId) - amount);
      }
    }
  }

  return wallets.map((w) => ({
    ...w,
    balance: balanceMap.get(w.id) ?? (w.initialBalance || 0),
  }));
}

/**
 * Mensimulasikan dampak pembelian impulsif terhadap jatah harian sampai tanggal reset.
 * @param {object} settings
 * @param {Array<object>} transactions
 * @param {number} purchaseAmount
 * @param {Date} [now]
 * @param {number|null} [totalWalletBalance]
 */
export function simulateImpulsePurchase(
  settings,
  transactions = [],
  purchaseAmount,
  now = new Date(),
  totalWalletBalance = null,
) {
  const summary = calculateBudgetSummary(settings, transactions, now, totalWalletBalance);
  const amount = Math.max(0, Number(purchaseAmount) || 0);
  const currentDailyLimit = summary.todayRemaining;
  const remainingAfterPurchase = summary.totalRemaining - amount;
  const newDailyLimit = Math.round(remainingAfterPurchase / summary.remainingDays);
  const dailyDrop = Math.max(0, summary.todayInitialLimit - newDailyLimit);
  const timeCost = calculateTimeCost(amount, settings.hourlyRate);

  let verdict = 'safe';
  let message = 'Masih aman! Jatah harianmu tetap positif sampai gajian.';
  if (remainingAfterPurchase <= 0) {
    verdict = 'danger';
    message = 'Bahaya! Pembelian ini bakal bikin dana bebasmu minus.';
  } else if (amount > summary.todayRemaining) {
    verdict = 'warning';
    message = 'Bisa beli, tapi hari ini langsung overbudget dan jatah besok ikut kepotong.';
  }

  return {
    amount,
    currentDailyLimit,
    newDailyLimit,
    dailyDrop,
    remainingAfterPurchase,
    remainingDays: summary.remainingDays,
    timeCost,
    verdict,
    message,
  };
}

/**
 * Menghitung progres batas anggaran per kategori (Category Caps).
 * @param {object} categoryCaps
 * @param {Array<object>} transactions
 */
export function calculateCategoryProgress(categoryCaps = {}, transactions = []) {
  const spentByCategory = new Map();
  for (const tx of transactions) {
    if (tx.type && tx.type !== 'expense') continue;
    const cat = tx.category || 'Lainnya';
    spentByCategory.set(cat, (spentByCategory.get(cat) || 0) + (tx.amount || 0));
  }

  return Object.entries(categoryCaps || {})
    .filter(([, cap]) => Number(cap) > 0)
    .map(([category, cap]) => {
      const limit = Number(cap);
      const spent = spentByCategory.get(category) || 0;
      const pct = Math.min(100, Math.round((spent / limit) * 100));
      return {
        category,
        limit,
        spent,
        pct,
        isOver: spent > limit,
      };
    });
}

/**
 * Menghitung patungan Split Bill termasuk pajak/service.
 * @param {number} subtotal
 * @param {number} taxPercent
 * @param {number} peopleCount
 */
export function calculateSplitBill(subtotal, taxPercent = 0, peopleCount = 2) {
  const base = Math.max(0, Number(subtotal) || 0);
  const tax = Math.max(0, Number(taxPercent) || 0);
  const people = Math.max(1, Math.round(Number(peopleCount) || 1));
  const totalWithTax = Math.round(base * (1 + tax / 100));
  const perPerson = Math.round(totalWithTax / people);
  return { totalWithTax, perPerson, people };
}

/**
 * Mengelompokkan total pengeluaran per bulan (YYYY-MM) untuk perbandingan antar siklus.
 * @param {Array<object>} allTransactions
 * @returns {Array<{ monthKey: string, label: string, total: number, count: number }>}
 */
export function calculateCycleHistory(allTransactions = []) {
  const byMonth = new Map();
  for (const tx of allTransactions) {
    if (tx.type && tx.type !== 'expense') continue;
    const dateKey = toLocalDateKey(tx.createdAt);
    const monthKey = dateKey.slice(0, 7);
    const prev = byMonth.get(monthKey) || { monthKey, total: 0, count: 0 };
    prev.total += tx.amount || 0;
    prev.count += 1;
    byMonth.set(monthKey, prev);
  }

  return Array.from(byMonth.values())
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
    .slice(0, 6)
    .map((item) => {
      const [y, m] = item.monthKey.split('-').map(Number);
      const label = new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
        month: 'short',
        year: 'numeric',
      });
      return { ...item, label };
    });
}

/**
 * Mengonversi nominal pengeluaran menjadi estimasi waktu kerja (Time-Cost).
 * @param {number} amount
 * @param {number} hourlyRate
 * @returns {{ hours: number, formatted: string } | null}
 */
export function calculateTimeCost(amount, hourlyRate) {
  if (!hourlyRate || hourlyRate <= 0 || !amount || amount <= 0) {
    return null;
  }

  const hours = amount / hourlyRate;
  if (hours < 1) {
    const minutes = Math.max(1, Math.round(hours * 60));
    return { hours, formatted: `${minutes} menit` };
  }

  const formattedHours = hours.toFixed(1).replace('.', ',');
  return { hours, formatted: `${formattedHours} jam` };
}
