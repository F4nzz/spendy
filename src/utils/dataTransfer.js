import { db } from '../db/database.js';
import { toLocalDateKey } from './budgetEngine.js';

/**
 * Menyusun payload JSON terstruktur untuk backup Spendy.
 * @param {object|null} settings
 * @param {Array<object>} transactions
 */
export function buildBackupPayload(settings, transactions) {
  return {
    app: 'Spendy',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: settings || null,
    transactions: transactions || [],
  };
}

/**
 * Memvalidasi struktur file JSON backup sebelum di-import ke IndexedDB.
 * @param {string|object} input
 */
export function validateBackupPayload(input) {
  let data = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch {
      throw new Error('File bukan format JSON yang valid.');
    }
  }

  if (!data || typeof data !== 'object' || !Array.isArray(data.transactions)) {
    throw new Error('Struktur backup tidak valid: daftar transaksi tidak ditemukan.');
  }

  if (data.settings !== null && data.settings !== undefined) {
    if (
      typeof data.settings !== 'object' ||
      typeof data.settings.cycleBudget !== 'number' ||
      typeof data.settings.resetDate !== 'number'
    ) {
      throw new Error('Struktur pengaturan siklus pada file backup tidak valid.');
    }
  }

  const sanitizedTransactions = data.transactions.map((tx, idx) => {
    if (
      !tx ||
      typeof tx.title !== 'string' ||
      typeof tx.amount !== 'number' ||
      !Number.isFinite(tx.amount) ||
      tx.amount <= 0 ||
      Number.isNaN(Date.parse(tx.createdAt))
    ) {
      throw new Error(`Data transaksi pada baris ke-${idx + 1} tidak valid.`);
    }

    return {
      rawText: tx.rawText || tx.title,
      title: tx.title.trim(),
      amount: Math.round(tx.amount),
      category: tx.category || 'Lainnya',
      type: tx.type || 'expense',
      createdAt: new Date(tx.createdAt).toISOString(),
    };
  });

  return {
    settings: data.settings ? { ...data.settings, id: 1 } : null,
    transactions: sanitizedTransactions,
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Mengonversi riwayat transaksi menjadi string CSV siap buka di Excel/Sheets.
 * @param {Array<object>} transactions
 * @returns {string}
 */
export function transactionsToCsv(transactions) {
  const header = ['Tanggal', 'Judul', 'Kategori', 'Tipe', 'Nominal', 'Catatan Asli'];
  const rows = (transactions || []).map((tx) => [
    escapeCsvCell(toLocalDateKey(tx.createdAt)),
    escapeCsvCell(tx.title),
    escapeCsvCell(tx.category || 'Lainnya'),
    escapeCsvCell(tx.type || 'expense'),
    escapeCsvCell(tx.amount),
    escapeCsvCell(tx.rawText || tx.title),
  ]);

  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportBackupJson() {
  const [settings, transactions] = await Promise.all([
    db.settings.get(1),
    db.transactions.orderBy('createdAt').reverse().toArray(),
  ]);
  const payload = buildBackupPayload(settings, transactions);
  const dateStr = toLocalDateKey(new Date());
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `spendy-backup-${dateStr}.json`,
    'application/json',
  );
}

export async function exportTransactionsCsv() {
  const transactions = await db.transactions.orderBy('createdAt').reverse().toArray();
  const csv = transactionsToCsv(transactions);
  const dateStr = toLocalDateKey(new Date());
  triggerDownload(
    `\uFEFF${csv}`,
    `spendy-transaksi-${dateStr}.csv`,
    'text/csv;charset=utf-8;',
  );
}

/**
 * Mengimpor data backup ke IndexedDB dengan mode 'replace' atau 'merge'.
 * @param {{ settings: object|null, transactions: Array<object> }} validatedData
 * @param {'replace'|'merge'} mode
 */
export async function importBackupData(validatedData, mode) {
  return db.transaction('rw', db.settings, db.transactions, async () => {
    if (mode === 'replace') {
      await db.transactions.clear();
      if (validatedData.settings) {
        await db.settings.put({ ...validatedData.settings, id: 1 });
      }
      if (validatedData.transactions.length > 0) {
        await db.transactions.bulkAdd(validatedData.transactions);
      }
      return { added: validatedData.transactions.length };
    }

    // Mode merge: hindari duplikasi transaksi berdasarkan signature waktu + judul + nominal
    const existing = await db.transactions.toArray();
    const existingKeys = new Set(
      existing.map((tx) => `${tx.createdAt}|${tx.title}|${tx.amount}`),
    );
    const toInsert = validatedData.transactions.filter(
      (tx) => !existingKeys.has(`${tx.createdAt}|${tx.title}|${tx.amount}`),
    );

    const currentSettings = await db.settings.get(1);
    if (!currentSettings && validatedData.settings) {
      await db.settings.put({ ...validatedData.settings, id: 1 });
    }
    if (toInsert.length > 0) {
      await db.transactions.bulkAdd(toInsert);
    }
    return { added: toInsert.length };
  });
}

