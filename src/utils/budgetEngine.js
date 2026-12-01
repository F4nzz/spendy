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
 * Menghitung ringkasan Safe-to-Spend harian dan status anggaran.
 * @param {object} settings
 * @param {Array<object>} [transactions]
 * @param {Date} [now]
 */
export function calculateBudgetSummary(settings, transactions = [], now = new Date()) {
  const initialFreeFunds = Math.max(
    0,
    (settings.cycleBudget || 0) - (settings.fixedBills || 0) - (settings.savingsTarget || 0),
  );
  const todayKey = toLocalDateKey(now);
  const cycleStart = settings.cycleStartDate || todayKey;

  let spentBeforeToday = 0;
  let spentToday = 0;

  for (const tx of transactions) {
    if (tx.type && tx.type !== 'expense') continue;
    const txKey = toLocalDateKey(tx.createdAt);
    if (txKey < cycleStart) continue;

    if (txKey < todayKey) {
      spentBeforeToday += tx.amount || 0;
    } else if (txKey === todayKey) {
      spentToday += tx.amount || 0;
    }
  }

  const remainingDays = getRemainingDaysInCycle(settings.resetDate || 1, now);
  const remainingBeforeToday = initialFreeFunds - spentBeforeToday;
  const todayInitialLimit = Math.round(remainingBeforeToday / remainingDays);
  const todayRemaining = todayInitialLimit - spentToday;
  const totalRemaining = initialFreeFunds - spentBeforeToday - spentToday;

  let status = 'safe';
  let microcopy = 'Aman banget! Hari ini masih bisa jajan';

  if (todayRemaining < 0 || todayInitialLimit <= 0) {
    status = 'overbudget';
    microcopy = 'Waduh, jajan hari ini kelewat batas. Jatah besok otomatis disesuaikan ya!';
  } else if (todayRemaining / todayInitialLimit < 0.2) {
    status = 'warning';
    microcopy = 'Rem dikit, sisa jatah hari ini tinggal';
  }

  return {
    initialFreeFunds,
    spentBeforeToday,
    spentToday,
    totalSpent: spentBeforeToday + spentToday,
    totalRemaining,
    remainingDays,
    todayInitialLimit,
    todayRemaining,
    status,
    microcopy,
  };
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

