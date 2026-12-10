import { useEffect, useRef, useState } from 'react';
import { ArrowUp, BookOpen, Bot, Clock, Sparkles, X } from 'lucide-react';
import { db } from '../db/database.js';
import {
  calculateBudgetSummary,
  formatIDR,
  simulateImpulsePurchase,
} from '../utils/budgetEngine.js';
import { parseTransactionInput } from '../utils/smartParser.js';

const QUICK_PROMPTS = [
  'Analisis Duitku 📊',
  'Bagi gaji 3jt',
  'Cara ngolah duit 💡',
  'Sepatu 350rb',
];

const VERDICT_BADGE = {
  safe: 'bg-emerald-500/15 text-emerald-700 dark:text-safe',
  warning: 'bg-amber-500/15 text-amber-700 dark:text-warning',
  danger: 'bg-red-500/15 text-red-700 dark:text-overbudget',
};

const VERDICT_LABEL = {
  safe: 'Gas, Masih Aman ✨',
  warning: 'Red Flag Tipis 🚩',
  danger: 'Duit Kurang! Gak Bisa Beli 🚨',
};

const MINI_LITERACY_TIPS = [
  'Aturan 24 Jam: Tunda beli barang non-kebutuhan minimal 24 jam. Kalau besok udah nggak kepengen, berarti tadi cuma lapar mata.',
  'Latte Factor: Jajan kecil Rp 25rb tiap hari kelihatan receh, tapi sebulan tembus Rp 750rb lho!',
  'Pay Yourself First: Sisihkan tabungan di awal saat uang masuk, bukan nunggu sisa akhir bulan (yang biasanya nggak pernah sisa).',
  'Anti-Paylater Konsumtif: Kalau sekarang belum mampu beli cash, nyicil buat gaya hidup cuma bikin gaji bulan depan udah habis sebelum cair.',
  'Rumus 2x Harga: Buat barang tersier/hobi, idealnya kamu baru "mampu" kalau punya uang dingin minimal 2x harga barangnya.',
];

const LITERACY_TOPICS = [
  {
    keywords: ['ngolah', 'kelola', 'atur duit', 'atur uang', 'cara atur'],
    title: 'Panduan Ngolah Duit Anti-Boncos',
    body: 'Langkah simpel ngolah duit begitu uang masuk:\n1. Pisahkan pos di Dompet (Bank buat tabungan/tagihan, E-Wallet/Tunai khusus jajan).\n2. Kunci 10–20% di awal buat tabungan (jangan nunggu sisa).\n3. Ikuti batas Safe-to-Spend harian di Home.\n4. Mau aku hitungkan pembagian gajimu? Ketik aja misal: "Bagi gaji 3jt"!',
  },
  {
    keywords: ['50/30/20', '50 30 20', 'bagi gaji', 'atur gaji'],
    title: 'Rumus 50 / 30 / 20',
    body: 'Formula klasik biar anti-boncos:\n• 50% Kebutuhan wajib (makan pokok, kos, transport, tagihan)\n• 30% Keinginan / jajan / hiburan\n• 20% Tabungan & dana darurat.\nKamu juga bisa ketik nominal gajimu, misal "Bagi gaji 3,5jt", biar aku langsung hitungkan angka Rupiah-nya!',
  },
  {
    keywords: ['darurat', 'emergency', 'dana darurat'],
    title: 'Dana Darurat Wajib Punya',
    body: 'Dana darurat itu tameng hidup biar nggak panik kalau HP rusak, sakit, atau resign mendadak. Target ideal untuk single: 3–6x pengeluaran bulanan. Simpan di rekening terpisah yang gampang dicairkan, bukan dicampur di dompet jajan!',
  },
  {
    keywords: ['paylater', 'cicilan', 'utang', 'pinjol', 'kredit'],
    title: 'Waspada Jebakan Paylater',
    body: 'Paylater itu bukan "uang tambahan", tapi utang yang memotong gajimu bulan depan plus bunga/biaya admin. Batas aman total cicilan maksimal 30% dari penghasilan. Jangan pernah nyicil buat jajan atau barang impulsif!',
  },
  {
    keywords: ['nabung', 'tabung', 'invest', 'investasi', 'sinking'],
    title: 'Nabung Dulu, Baru Jajan',
    body: 'Kesalahan paling sering: jajan dulu baru nabung sisanya. Ubah polanya:\n• Begitu uang masuk, langsung sisihkan minimal 10–20% ke tabungan/Celengan Target di tab Rencana.\n• Kalau ada sisa jatah harian yang nggak kepake, kumpulin ke celengan biar makin cepet kekumpul!',
  },
  {
    keywords: ['tips', 'literasi', 'hemat', 'boncos', 'boros', 'saran'],
    title: 'Tips Anti-Boncos Harian',
    body: '1. Catat pengeluaran di bawah 3 detik biar sadar ke mana uang lari.\n2. Pakai aturan 24 jam sebelum checkout e-commerce.\n3. Pisahkan dompet jajan & dompet tabungan (pakai fitur Dompet di Home).\n4. Cek Silent Drain di tab Analitik — musuh terbesar dompet sering kali jajan kecil yang terlalu sering!',
  },
];

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function matchLiteracyTopic(text) {
  const lower = text.toLowerCase();
  for (const topic of LITERACY_TOPICS) {
    if (topic.keywords.some((kw) => lower.includes(kw))) {
      return topic;
    }
  }
  return null;
}

function isPersonalDiagnosisQuery(text) {
  const lower = text.toLowerCase();
  return [
    'analisis',
    'analisa',
    'cek kondisi',
    'duitku',
    'keuanganku',
    'evaluasi',
    'dompetku',
    'rapor',
  ].some((kw) => lower.includes(kw));
}

function isSalarySplitQuery(text) {
  const lower = text.toLowerCase();
  return ['bagi gaji', 'olah gaji', 'atur gaji', 'olah duit', 'bagi duit', 'alokasi'].some(
    (kw) => lower.includes(kw),
  );
}

function buildPersonalDiagnosis(settings, transactions, totalWalletBalance) {
  const realBalance = Math.max(0, totalWalletBalance || 0);
  const summary = calculateBudgetSummary(settings, transactions, new Date(), realBalance);

  const freqMap = new Map();
  for (const tx of transactions) {
    if (tx.type && tx.type !== 'expense') continue;
    const cat = tx.category || 'Lainnya';
    const prev = freqMap.get(cat) || { category: cat, count: 0, total: 0 };
    prev.count += 1;
    prev.total += tx.amount || 0;
    freqMap.set(cat, prev);
  }
  const topDrain = Array.from(freqMap.values()).sort(
    (a, b) => b.count - a.count || b.total - a.total,
  )[0];

  if (realBalance <= 0) {
    return {
      title: 'Bedah Dompetmu 🔍',
      body: 'Saldo real di dompetmu masih Rp 0 nih! Isi dulu saldo Tunai/Bank/E-Wallet di tab Home (pakai tombol "+ Uang Masuk" atau ketuk kartu dompet), baru aku bisa bantu bedah cara ngolah duitmu secara akurat.',
    };
  }

  const suggestedSave = Math.round(realBalance * 0.2);
  const dailySafe = formatIDR(Math.max(0, summary.todayInitialLimit));
  const drainLine = topDrain
    ? `Kebocoran paling seringmu ada di "${topDrain.category}" (${topDrain.count}x, total ${formatIDR(topDrain.total)}).`
    : 'Belum ada pengeluaran tercatat di siklus ini — start yang bersih!';

  return {
    title: 'Bedah Dompetmu 🔍',
    body:
      `Saldo realmu sekarang ${formatIDR(realBalance)} untuk ${summary.remainingDays} hari ke depan (batas aman ~${dailySafe}/hari).\n\n` +
      `• ${drainLine}\n` +
      `• Saran ngolah duit: amankan minimal ${formatIDR(suggestedSave)} (20%) buat tabungan/darurat, sisanya jaga di bawah ${dailySafe}/hari biar nggak kering sebelum gajian!`,
  };
}

export default function ImpulseCheckModal({
  settings,
  transactions,
  totalWalletBalance = 0,
  wallets = [],
  onClose,
}) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Woi! Aku Spendy Buddy 👋 Bisa bantu cek aman nggaknya beli barang ("Sepatu 350rb"), bedah kondisi dompetmu ("Analisis Duitku"), atau bagi gaji ("Bagi gaji 3jt")!',
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function sendUserQuery(rawText) {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    const parsed = parseTransactionInput(trimmed);
    let botMsg;

    if (isPersonalDiagnosisQuery(trimmed)) {
      const diag = buildPersonalDiagnosis(settings, transactions, totalWalletBalance);
      botMsg = {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        literacyTitle: diag.title,
        text: diag.body,
      };
    } else if (isSalarySplitQuery(trimmed) && parsed.isValid) {
      const total = parsed.amount;
      const needs = Math.round(total * 0.5);
      const wants = Math.round(total * 0.3);
      const savings = total - needs - wants;
      const dailyWants = Math.round(wants / 30);

      botMsg = {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        literacyTitle: `Rencana Olah Duit ${formatIDR(total)}`,
        text:
          `Ini rekomendasi pembagian ${formatIDR(total)} biar aman sebulan:\n` +
          `• 50% Kebutuhan Wajib: ${formatIDR(needs)} (makan pokok, kos, transport)\n` +
          `• 30% Jajan & Hiburan: ${formatIDR(wants)} (~${formatIDR(dailyWants)}/hari)\n` +
          `• 20% Tabungan / Darurat: ${formatIDR(savings)} (langsung pisahkan di awal!)\n\n` +
          `Tips: Simpan porsi tabungan di Bank terpisah, dan jajan pakai E-Wallet/Tunai biar nggak kebablasan.`,
      };
    } else if (!parsed.isValid) {
      const literacyTopic = matchLiteracyTopic(trimmed);
      if (literacyTopic) {
        botMsg = {
          id: `b-${Date.now() + 1}`,
          sender: 'bot',
          literacyTitle: literacyTopic.title,
          text: literacyTopic.body,
        };
      } else {
        botMsg = {
          id: `b-${Date.now() + 1}`,
          sender: 'bot',
          text: pickRandom([
            'Harganya mana bestie? Tulis nominalnya buat cek beli (misal "Kopi 45rb"), atau tanya "Analisis Duitku", "Bagi gaji 3jt", atau "Cara ngolah duit"!',
            'Kalau mau cek barang kasih angkanya sekalian ya (misal "Sepatu 350rb"). Kalau mau tips keuangan, ketik aja "Cara ngolah duit", "Dana darurat", atau "Paylater"!',
          ]),
        };
      }
    } else {
      const realBalance = Math.max(0, totalWalletBalance || 0);
      const sim = simulateImpulsePurchase(
        settings,
        transactions,
        parsed.amount,
        new Date(),
        realBalance,
      );
      const cannotAfford = parsed.amount > realBalance;
      const shortfall = Math.max(0, parsed.amount - realBalance);
      const price = formatIDR(parsed.amount);
      const cur = formatIDR(sim.currentDailyLimit);
      const next = formatIDR(Math.max(0, sim.newDailyLimit));

      let replyText = '';
      if (cannotAfford) {
        replyText = pickRandom([
          `STOP dulu bestie! 🚨 Duitmu masih kurang ${formatIDR(shortfall)}! Saldo real di dompetmu sekarang cuma ${formatIDR(realBalance)}, jadi "${parsed.title}" (${price}) beneran BELUM BISA dibeli. Jangan nekat pake paylater ya!`,
          `Sadar woi! 💀 Saldo realmu baru ${formatIDR(realBalance)}, masih kurang ${formatIDR(shortfall)} buat beli "${parsed.title}" (${price}). Tutup keranjangnya, tabung dulu di tab Rencana!`,
        ]);
      } else if (sim.verdict === 'safe') {
        replyText = pickRandom([
          `Oke deh, beli "${parsed.title}" (${price}) masih masuk akal. Gasken mumpung dompet masih napas, tapi jangan kalap abis ini ya!`,
          `Aman sih bestie, "${parsed.title}" (${price}) belum bikin kamu makan promag akhir bulan. Tapi beneran butuh atau cuma FOMO nih?`,
        ]);
      } else if (sim.verdict === 'warning') {
        replyText = pickRandom([
          `Waduh, red flag nih 🚩 Kalau maksa beli "${parsed.title}" (${price}), jatah harianmu langsung nyungsep dari ${cur} jadi ${next}/hari. Siap hidup mode hemat ekstrem?`,
          `Yakin nih mau beli "${parsed.title}" (${price})? Jatah harianmu langsung kepotong jadi ${next}/hari lho. Gaya elite, ekonomi sulit nih ceritanya? 👀`,
        ]);
      } else {
        replyText = `Dompetmu bakal langsung mepet banget kalau beli "${parsed.title}" (${price}). Sisa dana setelah beli tinggal Rp 0 — mending tahan dulu ya!`;
      }

      botMsg = {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        text: replyText,
        sim: {
          ...sim,
          verdict: cannotAfford ? 'danger' : sim.verdict,
          cannotAfford,
          shortfall,
          realBalance,
        },
        literacyTip: pickRandom(MINI_LITERACY_TIPS),
        parsed,
        resolved: false,
      };
    }

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  }

  async function handleConfirmBuy(msg) {
    const hintedWallet = msg.parsed.walletHint
      ? wallets.find((w) => w.name.toLowerCase() === msg.parsed.walletHint.toLowerCase())
      : null;
    const walletId = hintedWallet?.id ?? wallets[0]?.id ?? null;

    await db.transactions.add({
      rawText: msg.parsed.rawText,
      title: msg.parsed.title,
      amount: msg.parsed.amount,
      category: msg.parsed.category,
      type: 'expense',
      walletId,
      createdAt: new Date().toISOString(),
    });

    const price = formatIDR(msg.parsed.amount);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msg.id ? { ...m, resolved: true } : m)),
      {
        id: `b-saved-${Date.now()}`,
        sender: 'bot',
        text: pickRandom([
          `Yaudah deh terserah sultan 🫡 "${msg.parsed.title}" (${price}) udah aku catat. Jangan lupa tanggung jawab sama jatah besok ya!`,
          `Oke, resmi masuk pengeluaran (${price}) 💸 Semoga beneran kepake, bukan cuma jadi pajangan abis unboxing!`,
        ]),
      },
    ]);
  }

  function handleSkipBuy(msg) {
    const price = formatIDR(msg.parsed.amount);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msg.id ? { ...m, resolved: true } : m)),
      {
        id: `b-skip-${Date.now()}`,
        sender: 'bot',
        text: pickRandom([
          `NAH GITU DONG! 🔥 Kamu baru aja nyelametin ${price} dari godaan setan checkout. Respect++!`,
          `Self-control level dewa! 💪 ${price} aman sentosa. Kalau emang pengen, masukin aja ke Celengan Target di tab Rencana!`,
        ]),
      },
    ]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendUserQuery(input);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/60 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[84vh] sm:h-[600px] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-slate-dark">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-off-white">
                Spendy Buddy
              </h3>
              <p className="text-[11px] text-emerald-600 dark:text-safe">
                Polisi Checkout &amp; Asisten Olah Duit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup chatbot"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-dark/60">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-2.5 ${
                    isUser
                      ? 'rounded-br-sm bg-safe font-medium text-slate-dark'
                      : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800 shadow-xs dark:border-white/10 dark:bg-slate-900 dark:text-off-white/90'
                  }`}
                >
                  {msg.literacyTitle && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                      <BookOpen className="h-3 w-3" />
                      <span>{msg.literacyTitle}</span>
                    </span>
                  )}

                  {msg.sim && (
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        VERDICT_BADGE[msg.sim.verdict]
                      }`}
                    >
                      {VERDICT_LABEL[msg.sim.verdict]}
                    </span>
                  )}

                  <p className="whitespace-pre-line">{msg.text}</p>

                  {msg.sim && (
                    <div className="space-y-2 pt-0.5">
                      {msg.sim.cannotAfford ? (
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          <div className="rounded-xl bg-slate-100 px-2.5 py-1.5 dark:bg-white/5">
                            <p className="text-slate-500 dark:text-off-white/55">Saldo realmu</p>
                            <p className="font-bold tabular-nums">
                              {formatIDR(msg.sim.realBalance)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-red-500/10 px-2.5 py-1.5">
                            <p className="text-red-600/80 dark:text-red-300">Duit kurang</p>
                            <p className="font-bold tabular-nums text-red-600 dark:text-overbudget">
                              {formatIDR(msg.sim.shortfall)}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          <div className="rounded-xl bg-slate-100 px-2.5 py-1.5 dark:bg-white/5">
                            <p className="text-slate-500 dark:text-off-white/55">Sekarang</p>
                            <p className="font-bold tabular-nums">
                              {formatIDR(msg.sim.currentDailyLimit)}/hr
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-100 px-2.5 py-1.5 dark:bg-white/5">
                            <p className="text-slate-500 dark:text-off-white/55">Setelah beli</p>
                            <p className="font-bold tabular-nums text-amber-600 dark:text-warning">
                              {formatIDR(Math.max(0, msg.sim.newDailyLimit))}/hr
                            </p>
                          </div>
                        </div>
                      )}

                      {msg.sim.timeCost && (
                        <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-off-white/65">
                          <Clock className="h-3 w-3 text-warning" />
                          <span>Tukar {msg.sim.timeCost.formatted} keringat kerjamu tuh!</span>
                        </p>
                      )}

                      {msg.literacyTip && (
                        <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 px-2.5 py-2 text-[11px] text-sky-900 dark:text-sky-200">
                          <strong>💡 Ilmu Duit:</strong> {msg.literacyTip}
                        </div>
                      )}

                      {!msg.resolved && (
                        <div className="flex gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleSkipBuy(msg)}
                            className="flex-1 rounded-xl bg-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-300 dark:bg-white/10 dark:text-off-white"
                          >
                            {msg.sim.cannotAfford ? 'Oke, Nabung Dulu 💪' : 'Gak Jadi, Tobat 😇'}
                          </button>
                          {!msg.sim.cannotAfford && (
                            <button
                              type="button"
                              onClick={() => handleConfirmBuy(msg)}
                              className="flex-1 rounded-xl bg-safe px-2.5 py-1.5 text-[11px] font-semibold text-slate-dark hover:brightness-110"
                            >
                              Bodo Amat, Beli 🔥
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Quick prompts & Input */}
        <div className="border-t border-slate-200 bg-white p-3 space-y-2 dark:border-white/10 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-safe" />
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendUserQuery(prompt)}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-safe dark:border-white/10 dark:bg-white/5 dark:text-off-white/80"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ketik "Analisis Duitku", "Bagi gaji 3jt", atau "Sepatu 350rb"...'
              className="flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-safe dark:border-white/15 dark:bg-white/5 dark:text-off-white"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Kirim pertanyaan"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-safe text-slate-dark hover:brightness-110 disabled:opacity-40"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
