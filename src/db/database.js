import Dexie from 'dexie';

export const db = new Dexie('SpendyDB');

db.version(1).stores({
  settings: 'id',
  transactions: '++id, category, type, createdAt',
});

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

