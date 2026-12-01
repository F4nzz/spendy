export const CATEGORIES = [
  'Makan & Minum',
  'Transportasi',
  'Belanja',
  'Hiburan',
  'Lainnya',
];

const CATEGORY_KEYWORDS = {
  'Makan & Minum': [
    'kopi', 'coffee', 'es', 'teh', 'boba', 'matcha', 'makan', 'nasi',
    'bakso', 'mie', 'ayam', 'soto', 'gorengan', 'jajan', 'snack',
    'sarapan', 'lunch', 'dinner', 'warteg', 'cafe', 'minum', 'air',
    'roti', 'kue', 'seblak', 'geprek', 'martabak', 'susu', 'pecel',
  ],
  Transportasi: [
    'bensin', 'pertamax', 'pertalite', 'parkir', 'gojek', 'goride',
    'gocar', 'grab', 'maxim', 'ojol', 'tol', 'krl', 'mrt', 'tj',
    'transjakarta', 'bus', 'kereta', 'angkot', 'servis', 'oli', 'tambal',
  ],
  Belanja: [
    'belanja', 'shopee', 'tokped', 'tokopedia', 'lazada', 'indomaret',
    'alfamart', 'minimarket', 'sabun', 'shampoo', 'skincare', 'baju',
    'sepatu', 'kaos', 'celana', 'atk', 'pulpen', 'buku', 'galon',
    'gas', 'token', 'listrik', 'kuota', 'pulsa',
  ],
  Hiburan: [
    'nonton', 'bioskop', 'netflix', 'spotify', 'youtube', 'game',
    'topup', 'steam', 'konser', 'tiket', 'karaoke', 'billiard',
    'bowling', 'komik', 'novel',
  ],
};

const WALLET_KEYWORDS = {
  Tunai: ['cash', 'tunai', 'uang pas'],
  'E-Wallet': ['qris', 'gopay', 'dana', 'ovo', 'shopeepay', 'spay', 'linkaja', 'ewallet'],
  Bank: ['bank', 'bca', 'mandiri', 'bri', 'bni', 'jago', 'seabank', 'debit', 'tf', 'transfer'],
};

const AMOUNT_REGEX = /(?:^|\s)(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|k|rb|ribu)?(?=\s|$|[.,!?])/i;

function parseMatchedAmount(numStr, suffix) {
  const unit = suffix ? suffix.toLowerCase() : '';

  if (unit === 'jt' || unit === 'juta') {
    const normalized = Number(numStr.replace(',', '.'));
    return Math.round(normalized * 1_000_000);
  }

  if (unit === 'k' || unit === 'rb' || unit === 'ribu') {
    const normalized = Number(numStr.replace(',', '.'));
    return Math.round(normalized * 1_000);
  }

  if (/^\d{1,3}([.,]\d{3})+$/.test(numStr)) {
    return Number(numStr.replace(/[.,]/g, ''));
  }

  return Math.round(Number(numStr.replace(',', '.')));
}

/**
 * Mendeteksi kategori otomatis berdasarkan kata kunci dalam teks transaksi.
 * @param {string} text
 * @returns {string}
 */
export function detectCategory(text) {
  const lower = (text || '').toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      const pattern = new RegExp(`\\b${keyword}\\b`, 'i');
      if (pattern.test(lower)) {
        return category;
      }
    }
  }
  return 'Lainnya';
}

/**
 * Mendeteksi nama dompet yang cocok dari kata kunci teks (Tunai / E-Wallet / Bank).
 * @param {string} text
 * @returns {string | null}
 */
export function detectWalletHint(text) {
  const lower = (text || '').toLowerCase();
  for (const [walletName, keywords] of Object.entries(WALLET_KEYWORDS)) {
    for (const keyword of keywords) {
      const pattern = new RegExp(`\\b${keyword}\\b`, 'i');
      if (pattern.test(lower)) {
        return walletName;
      }
    }
  }
  return null;
}

/**
 * Memecah input teks 1-baris menjadi nominal, judul, kategori, tipe, dan petunjuk dompet.
 * Awalan "+" menandakan pemasukan tambahan (misal: "+500rb bonus").
 * @param {string} rawText
 */
export function parseTransactionInput(rawText) {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return {
      rawText: '',
      title: '',
      amount: 0,
      category: 'Lainnya',
      type: 'expense',
      walletHint: null,
      isValid: false,
    };
  }

  const isIncome = trimmed.startsWith('+');
  const workingText = isIncome ? trimmed.slice(1).trim() : trimmed;
  const match = workingText.match(AMOUNT_REGEX);
  let amount = 0;
  let title = workingText;

  if (match) {
    amount = parseMatchedAmount(match[1], match[2]);
    title = (
      workingText.slice(0, match.index) +
      workingText.slice(match.index + match[0].length)
    )
      .replace(/\s+/g, ' ')
      .trim();
  }

  const category = isIncome ? 'Pemasukan' : detectCategory(title || workingText);
  const walletHint = detectWalletHint(workingText);

  if (!title) {
    title = isIncome ? 'Pemasukan Tambahan' : category;
  }

  return {
    rawText: trimmed,
    title,
    amount: Number.isFinite(amount) && amount > 0 ? amount : 0,
    category,
    type: isIncome ? 'income' : 'expense',
    walletHint,
    isValid: Number.isFinite(amount) && amount > 0,
  };
}
