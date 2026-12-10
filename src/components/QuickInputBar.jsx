import { useMemo, useState } from 'react';
import { ArrowUp, Clock, Mic, MicOff, Sparkles, Wallet } from 'lucide-react';
import { db } from '../db/database.js';
import { calculateTimeCost, formatIDR } from '../utils/budgetEngine.js';
import { CATEGORIES, parseTransactionInput } from '../utils/smartParser.js';

const STARTER_PRESETS = [
  { label: 'Kopi 22rb', rawText: 'Kopi 22rb', title: 'Kopi', amount: 22000, category: 'Makan & Minum' },
  { label: 'Makan 25rb', rawText: 'Makan 25rb', title: 'Makan', amount: 25000, category: 'Makan & Minum' },
  { label: 'Parkir 5rb', rawText: 'Parkir 5rb', title: 'Parkir', amount: 5000, category: 'Transportasi' },
];

export default function QuickInputBar({ hourlyRate, transactions = [], wallets = [] }) {
  const [text, setText] = useState('');
  const [entryMode, setEntryMode] = useState('expense'); // 'expense' | 'income'
  const [manualCategory, setManualCategory] = useState(null);
  const [manualWalletId, setManualWalletId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [listening, setListening] = useState(false);

  const SpeechRecognitionApi =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  function startVoiceInput() {
    if (!SpeechRecognitionApi || listening) return;
    const recognition = new SpeechRecognitionApi();
    recognition.lang = 'id-ID';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setText(transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  const normalizedInput =
    entryMode === 'income' && text.trim() && !text.trim().startsWith('+')
      ? `+${text.trim()}`
      : text;
  const parsed = parseTransactionInput(normalizedInput);
  const activeCategory = parsed.type === 'income'
    ? 'Pemasukan'
    : manualCategory || parsed.category;
  const timeCost = parsed.type === 'expense'
    ? calculateTimeCost(parsed.amount, hourlyRate)
    : null;

  const hintedWallet = parsed.walletHint
    ? wallets.find((w) => w.name.toLowerCase() === parsed.walletHint.toLowerCase())
    : null;
  const activeWalletId = manualWalletId ?? hintedWallet?.id ?? wallets[0]?.id ?? null;

  const quickPresets = useMemo(() => {
    const expenses = transactions.filter((t) => !t.type || t.type === 'expense');
    if (expenses.length === 0) return STARTER_PRESETS;

    const counts = new Map();
    for (const tx of expenses) {
      const key = `${tx.title.toLowerCase()}|${tx.amount}`;
      const prev = counts.get(key) || {
        label: `${tx.title} ${Math.round(tx.amount / 1000)}rb`,
        rawText: tx.rawText || `${tx.title} ${tx.amount}`,
        title: tx.title,
        amount: tx.amount,
        category: tx.category || 'Lainnya',
        walletId: tx.walletId ?? null,
        count: 0,
      };
      prev.count += 1;
      counts.set(key, prev);
    }

    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [transactions]);

  function handleTextChange(value) {
    setText(value);
    if (!value.trim()) {
      setManualCategory(null);
      setManualWalletId(null);
    }
  }

  async function saveTransaction(payload) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await db.transactions.add({
        ...payload,
        createdAt: new Date().toISOString(),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!parsed.isValid || submitting) return;

    await saveTransaction({
      rawText: parsed.rawText,
      title: parsed.title,
      amount: parsed.amount,
      category: activeCategory,
      type: parsed.type,
      walletId: activeWalletId,
    });
    setText('');
    setManualCategory(null);
    setManualWalletId(null);
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-white/10 dark:bg-slate-dark/95">
      <div className="mx-auto max-w-md px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold dark:border-white/10 dark:bg-white/5">
            <button
              type="button"
              onClick={() => setEntryMode('expense')}
              className={`rounded-full px-3 py-1 transition ${
                entryMode === 'expense'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-off-white'
                  : 'text-slate-500 dark:text-off-white/60'
              }`}
            >
              Keluar
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('income')}
              className={`rounded-full px-3 py-1 transition ${
                entryMode === 'income'
                  ? 'bg-safe text-slate-dark shadow-xs'
                  : 'text-slate-500 dark:text-off-white/60'
              }`}
            >
              + Masuk
            </button>
          </div>
          <span className="text-[10px] text-slate-400 dark:text-off-white/45">
            {entryMode === 'income' ? 'Catat uang masuk ke dompet' : 'Catat pengeluaran harian'}
          </span>
        </div>

        {text.trim().length === 0 ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-safe" />
            {quickPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={submitting}
                onClick={() =>
                  saveTransaction({
                    rawText: preset.rawText,
                    title: preset.title,
                    amount: preset.amount,
                    category: preset.category,
                    type: 'expense',
                    walletId: preset.walletId ?? wallets[0]?.id ?? null,
                  })
                }
                className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:border-safe hover:text-emerald-700 dark:border-white/10 dark:bg-white/5 dark:text-off-white/80 dark:hover:border-safe dark:hover:text-safe"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-slate-900/95">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-800 dark:text-off-white">
                {parsed.isValid ? parsed.title : 'Ketik nominal, misal "22rb qris" atau "+500rb bonus"'}
              </span>
              {parsed.isValid && (
                <span className="shrink-0 font-bold tabular-nums text-emerald-600 dark:text-safe">
                  {parsed.type === 'income' ? '+' : ''}
                  {formatIDR(parsed.amount)}
                </span>
              )}
            </div>

            {parsed.isValid && parsed.type === 'income' && (
              <span className="inline-block rounded-full bg-safe/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-safe">
                Pemasukan Tambahan (menambah dana bebas)
              </span>
            )}

            {parsed.isValid && timeCost && (
              <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-off-white/60">
                <Clock className="h-3 w-3 text-warning" />
                <span>
                  {formatIDR(parsed.amount)} = {timeCost.formatted} kerjamu
                </span>
              </p>
            )}

            {parsed.type === 'expense' && (
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((category) => {
                  const selected = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setManualCategory(category)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        selected
                          ? 'bg-safe text-slate-dark'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-white/10 dark:text-off-white/75 dark:hover:bg-white/15'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            )}

            {wallets.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5 no-scrollbar">
                <Wallet className="h-3 w-3 shrink-0 text-slate-400 dark:text-off-white/45" />
                {wallets.map((w) => {
                  const selected = activeWalletId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setManualWalletId(w.id)}
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                        selected
                          ? 'bg-slate-900 text-off-white dark:bg-off-white dark:text-slate-dark'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-off-white/70'
                      }`}
                    >
                      {w.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder={
              entryMode === 'income'
                ? 'Contoh: "Bonus 500rb bca" atau "Refund 50k"'
                : 'Catat: "Kopi 22rb qris" atau "Parkir 5rb cash"'
            }
            className="flex-1 min-w-0 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white dark:placeholder:text-off-white/40"
          />
          {SpeechRecognitionApi && (
            <button
              type="button"
              onClick={startVoiceInput}
              aria-label="Input suara"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition ${
                listening
                  ? 'border-overbudget bg-overbudget/15 text-overbudget animate-pulse'
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white/80'
              }`}
            >
              {listening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
            </button>
          )}
          <button
            type="submit"
            disabled={!parsed.isValid || submitting}
            aria-label="Simpan transaksi"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-safe text-slate-dark transition hover:brightness-110 disabled:opacity-35"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
