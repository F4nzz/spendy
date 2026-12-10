import { useEffect, useRef, useState } from 'react';
import { ArrowUp, BookOpen, Bot, Clock, PiggyBank, Sparkles, X } from 'lucide-react';
import { db } from '../db/database.js';
import {
  calculateBudgetSummary,
  formatIDR,
  simulateImpulsePurchase,
} from '../utils/budgetEngine.js';
import { parseTransactionInput } from '../utils/smartParser.js';

const QUICK_PROMPTS = [
  'Roast Aku 🔥',
  'Cek Tagihan 📋',
  'Tantangan 🎯',
  'Analisis Duitku 📊',
  'Bagi gaji 3jt',
  'Sepatu 600rb',
];

const PERSONAS = [
  { id: 'sarkas', label: 'Sarkas 🔥' },
  { id: 'bestie', label: 'Bestie 💖' },
  { id: 'mentor', label: 'Mentor 👔' },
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
  'Pay Yourself First: Sisihkan tabungan di awal saat uang masuk, bukan nunggu sisa akhir bulan.',
  'Anti-Paylater Konsumtif: Kalau belum mampu beli cash, nyicil buat gaya hidup cuma motong gaji bulan depan.',
  'Rumus 2x Harga: Buat barang tersier/hobi, idealnya kamu baru "mampu" kalau punya uang dingin minimal 2x harga barangnya.',
];

const LITERACY_TOPICS = [
  {
    keywords: ['ngolah', 'kelola', 'atur duit', 'atur uang', 'cara atur'],
    title: 'Panduan Ngolah Duit Anti-Boncos',
    body: 'Langkah simpel ngolah duit begitu uang masuk:\n1. Pisahkan pos di Dompet (Bank buat tabungan/tagihan, E-Wallet/Tunai khusus jajan).\n2. Kunci 10–20% di awal buat tabungan.\n3. Ikuti batas Safe-to-Spend harian di Home.\n4. Ketik misal "Bagi gaji 3jt" kalau mau aku hitungkan alokasinya!',
  },
  {
    keywords: ['50/30/20', '50 30 20', 'bagi gaji', 'atur gaji'],
    title: 'Rumus 50 / 30 / 20',
    body: 'Formula klasik biar anti-boncos:\n• 50% Kebutuhan wajib (makan pokok, kos, transport, tagihan)\n• 30% Keinginan / jajan / hiburan\n• 20% Tabungan & dana darurat.\nKetik nominal gajimu (misal "Bagi gaji 3,5jt") biar langsung aku hitungkan!',
  },
  {
    keywords: ['darurat', 'emergency', 'dana darurat'],
    title: 'Dana Darurat Wajib Punya',
    body: 'Dana darurat itu tameng hidup biar nggak panik kalau HP rusak, sakit, atau resign mendadak. Target ideal single: 3–6x pengeluaran bulanan, simpan terpisah dari dompet jajan!',
  },
  {
    keywords: ['paylater', 'cicilan', 'utang', 'pinjol', 'kredit'],
    title: 'Waspada Jebakan Paylater',
    body: 'Paylater bukan uang tambahan, tapi utang yang motong gaji bulan depan plus bunga/admin. Batas aman total cicilan maksimal 30% penghasilan. Hindari nyicil barang konsumtif!',
  },
  {
    keywords: ['nabung', 'tabung', 'invest', 'investasi', 'sinking'],
    title: 'Nabung Dulu, Baru Jajan',
    body: 'Begitu uang masuk, langsung pisahkan 10–20% ke rekening tabungan atau Celengan Target di tab Rencana. Sisanya baru dikelola lewat Safe-to-Spend harian!',
  },
  {
    keywords: ['tips', 'literasi', 'hemat', 'boncos', 'boros', 'saran'],
    title: 'Tips Anti-Boncos Harian',
    body: '1. Pakai aturan 24 jam sebelum checkout e-commerce.\n2. Pisahkan dompet jajan & dompet tabungan.\n3. Cek Silent Drain di tab Analitik — musuh terbesar dompet sering kali jajan kecil yang terlalu sering!',
  },
];

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function getWelcomeByPersona(persona) {
  if (persona === 'bestie') {
    return 'Hai bestie! 💖 Aku Spendy Buddy. Mau cek barang impian, cek tagihan, minta tantangan hemat, atau analisis dompetmu? Spill aja di sini ya!';
  }
  if (persona === 'mentor') {
    return 'Halo. Saya Spendy Buddy, asisten literasi finansial Anda. Silakan ketik simulasi pembelian (misal "Sepatu 350rb"), "Analisis Duitku", "Cek Tagihan", atau "Bagi gaji 3jt".';
  }
  return 'Woi! Aku Spendy Buddy 🔥 Bisa cek aman nggaknya beli barang ("Sepatu 350rb"), roast pengeluaranmu ("Roast Aku"), cek tagihan, sampai bagi gaji ("Bagi gaji 3jt")!';
}

function matchLiteracyTopic(text) {
  const lower = text.toLowerCase();
  for (const topic of LITERACY_TOPICS) {
    if (topic.keywords.some((kw) => lower.includes(kw))) return topic;
  }
  return null;
}

function buildRoastReply(transactions, persona) {
  const expenses = transactions.filter((t) => !t.type || t.type === 'expense');
  if (expenses.length === 0) {
    return {
      title: 'Roast Pengeluaran 🔥',
      body:
        persona === 'mentor'
          ? 'Belum ada pengeluaran tercatat pada siklus ini. Pertahankan disiplin pencatatan Anda.'
          : 'Lah, masih bersih banget nih belum ada pengeluaran? Antara kamu emang suci hemat banget, atau pura-pura lupa nyatet jajan tadi siang 🤨',
    };
  }

  const catMap = new Map();
  const itemMap = new Map();
  let totalSpent = 0;

  for (const tx of expenses) {
    totalSpent += tx.amount || 0;
    const cat = tx.category || 'Lainnya';
    const cPrev = catMap.get(cat) || { name: cat, count: 0, total: 0 };
    cPrev.count += 1;
    cPrev.total += tx.amount || 0;
    catMap.set(cat, cPrev);

    const key = tx.title.toLowerCase();
    const iPrev = itemMap.get(key) || { name: tx.title, count: 0, total: 0 };
    iPrev.count += 1;
    iPrev.total += tx.amount || 0;
    itemMap.set(key, iPrev);
  }

  const topCat = Array.from(catMap.values()).sort((a, b) => b.total - a.total)[0];
  const topItem = Array.from(itemMap.values()).sort((a, b) => b.count - a.count || b.total - a.total)[0];

  if (persona === 'bestie') {
    return {
      title: 'Evaluasi Manja 💖',
      body: `Bestie, total pengeluaranmu siklus ini udah ${formatIDR(totalSpent)} (${expenses.length}x transaksi). Paling banyak lari ke "${topCat.name}" (${formatIDR(topCat.total)}), terutama "${topItem.name}" (${topItem.count}x). Yuk pelan-pelan direm dikit biar akhir bulan tetap tenang ya!`,
    };
  }

  if (persona === 'mentor') {
    return {
      title: 'Audit Pengeluaran Siklus 👔',
      body: `Total pengeluaran tercatat: ${formatIDR(totalSpent)} dari ${expenses.length} transaksi.\n• Pos terbesar: ${topCat.name} (${formatIDR(topCat.total)}).\n• Item tersering: ${topItem.name} (${topItem.count}x, total ${formatIDR(topItem.total)}).\nRekomendasi: kurangi frekuensi di kategori ${topCat.name} minimal 20% minggu depan.`,
    };
  }

  return {
    title: 'Roast Pengeluaran 🔥',
    body: `Waduh, total udah habis ${formatIDR(totalSpent)} dari ${expenses.length}x transaksi nih! 💀\nJuara borosmu di "${topCat.name}" (${formatIDR(topCat.total)}), apalagi "${topItem.name}" udah ${topItem.count}x beli (total ${formatIDR(topItem.total)}). Ini lagi hobi jajan atau lagi ngasih makan ego sih? Rem woi! 🚦`,
  };
}

function buildBillsReply(bills, recurring) {
  const unpaid = bills.filter((b) => !b.isPaid);
  const unpaidTotal = unpaid.reduce((s, b) => s + (b.amount || 0), 0);

  let lines = [];
  if (bills.length === 0) {
    lines.push('• Belum ada tagihan wajib di tab Rencana.');
  } else if (unpaid.length === 0) {
    lines.push(`• Mantap! Semua ${bills.length} tagihan wajib siklus ini sudah LUNAS 🎉`);
  } else {
    lines.push(`• Masih ada ${unpaid.length} tagihan BELUM lunas (total ${formatIDR(unpaidTotal)}):`);
    unpaid.forEach((b) => lines.push(`  - ${b.title}: ${formatIDR(b.amount)}`));
  }

  if (recurring.length > 0) {
    const recTotal = recurring.reduce((s, r) => s + (r.amount || 0), 0);
    lines.push(`• Langganan otomatis aktif: ${recurring.length} item (total ${formatIDR(recTotal)}/bln).`);
  }

  return {
    title: 'Cek Tagihan & Langganan 📋',
    body: lines.join('\n'),
  };
}

function buildChallengeReply(summary, persona) {
  const safeDaily = Math.max(15000, summary.todayInitialLimit || 30000);
  const targetSpend = Math.round(safeDaily * 0.6);
  const targetSave = Math.max(10000, safeDaily - targetSpend);

  const challenges = [
    `Misi Hari Ini: Jajan maksimal ${formatIDR(targetSpend)} aja! Sisa ${formatIDR(targetSave)}-nya langsung amanin ke Celengan Target di tab Rencana.`,
    'Misi "No-Buy Minuman Manis": Hari ini cuma minum air putih/bikin sendiri. Lihat berapa puluh ribu yang berhasil kamu selametin!',
    'Misi "Puasa Checkout": Dilarang buka keranjang e-commerce sampai besok pagi. Kalau tahan, streak anti-boncosmu makin kokoh!',
  ];

  const intro =
    persona === 'sarkas'
      ? 'Berani terima tantangan gak nih? 😏\n'
      : persona === 'bestie'
        ? 'Yuk main challenge seru hari ini bestie! ✨\n'
        : 'Rekomendasi tantangan penghematan hari ini:\n';

  return {
    title: 'Tantangan Hemat Harian 🎯',
    body: `${intro}${pickRandom(challenges)}`,
  };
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
      body: 'Saldo real di dompetmu masih Rp 0 nih! Isi dulu saldo Tunai/Bank/E-Wallet di tab Home (pakai tombol "+ Uang Masuk" atau ketuk kartu dompet), baru aku bisa bedah cara ngolah duitmu secara akurat.',
    };
  }

  const suggestedSave = Math.round(realBalance * 0.2);
  const dailySafe = formatIDR(Math.max(0, summary.todayInitialLimit));
  const drainLine = topDrain
    ? `Kebocoran terseringmu di "${topDrain.category}" (${topDrain.count}x, total ${formatIDR(topDrain.total)}).`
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
  bills = [],
  recurring = [],
  totalWalletBalance = 0,
  wallets = [],
  onClose,
}) {
  const [persona, setPersona] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('spendy-bot-persona') || 'sarkas';
    }
    return 'sarkas';
  });
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      sender: 'bot',
      text: getWelcomeByPersona(
        typeof window !== 'undefined'
          ? localStorage.getItem('spendy-bot-persona') || 'sarkas'
          : 'sarkas',
      ),
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function switchPersona(nextPersona) {
    setPersona(nextPersona);
    localStorage.setItem('spendy-bot-persona', nextPersona);
    setMessages((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}`,
        sender: 'bot',
        text: getWelcomeByPersona(nextPersona),
      },
    ]);
  }

  function sendUserQuery(rawText) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    const parsed = parseTransactionInput(trimmed);
    const realBalance = Math.max(0, totalWalletBalance || 0);
    const summary = calculateBudgetSummary(settings, transactions, new Date(), realBalance);
    let botMsg;

    if (['roast', 'dosa', 'borosku'].some((k) => lower.includes(k))) {
      const roast = buildRoastReply(transactions, persona);
      botMsg = {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        literacyTitle: roast.title,
        text: roast.body,
      };
    } else if (['tagihan', 'langganan', 'cicilan bulan'].some((k) => lower.includes(k))) {
      const res = buildBillsReply(bills, recurring);
      botMsg = {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        literacyTitle: res.title,
        text: res.body,
      };
    } else if (['tantangan', 'challenge', 'misi'].some((k) => lower.includes(k))) {
      const ch = buildChallengeReply(summary, persona);
      botMsg = {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        literacyTitle: ch.title,
        text: ch.body,
      };
    } else if (
      ['analisis', 'analisa', 'cek kondisi', 'duitku', 'keuanganku', 'evaluasi', 'dompetku'].some(
        (k) => lower.includes(k),
      )
    ) {
      const diag = buildPersonalDiagnosis(settings, transactions, realBalance);
      botMsg = {
        id: `b-${Date.now() + 1}`,
        sender: 'bot',
        literacyTitle: diag.title,
        text: diag.body,
      };
    } else if (
      ['bagi gaji', 'olah gaji', 'atur gaji', 'olah duit', 'bagi duit', 'alokasi'].some((k) =>
        lower.includes(k),
      ) &&
      parsed.isValid
    ) {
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
          `• 50% Kebutuhan Wajib: ${formatIDR(needs)}\n` +
          `• 30% Jajan & Hiburan: ${formatIDR(wants)} (~${formatIDR(dailyWants)}/hari)\n` +
          `• 20% Tabungan / Darurat: ${formatIDR(savings)} (pisahkan di awal!)\n\n` +
          `Tips: Simpan tabungan di Bank terpisah, dan jajan pakai E-Wallet/Tunai biar terkontrol.`,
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
          text:
            persona === 'mentor'
              ? 'Mohon sertakan nominal harga untuk simulasi pembelian (contoh: "Sepatu 350rb"), atau ketik "Analisis Duitku", "Cek Tagihan", atau "Bagi gaji 3jt".'
              : 'Harganya mana bestie? Tulis nominalnya buat cek beli (misal "Sepatu 350rb"), atau coba ketik "Roast Aku", "Cek Tagihan", "Tantangan", atau "Bagi gaji 3jt"!',
        };
      }
    } else {
      const sim = simulateImpulsePurchase(
        settings,
        transactions,
        parsed.amount,
        new Date(),
        realBalance,
      );
      const cannotAfford = parsed.amount > realBalance;
      const shortfall = Math.max(0, parsed.amount - realBalance);
      const dailySavePlan = Math.max(10_000, Math.round((sim.currentDailyLimit || 30_000) * 0.3));
      const daysToSave = cannotAfford ? Math.ceil(shortfall / dailySavePlan) : 0;

      const price = formatIDR(parsed.amount);
      const cur = formatIDR(sim.currentDailyLimit);
      const next = formatIDR(Math.max(0, sim.newDailyLimit));

      let replyText = '';
      if (cannotAfford) {
        if (persona === 'bestie') {
          replyText = `Aduh bestie, sabar dulu ya 💖 Saldo realmu baru ${formatIDR(realBalance)}, masih kurang ${formatIDR(shortfall)} buat "${parsed.title}" (${price}). Kalau nabung ${formatIDR(dailySavePlan)}/hari, sekitar ${daysToSave} hari lagi kebeli kok!`;
        } else if (persona === 'mentor') {
          replyText = `Saldo real Anda (${formatIDR(realBalance)}) belum mencukupi untuk "${parsed.title}" (${price}), kurang ${formatIDR(shortfall)}. Dengan menyisihkan ${formatIDR(dailySavePlan)}/hari, target ini tercapai dalam ±${daysToSave} hari.`;
        } else {
          replyText = `STOP dulu bestie! 🚨 Duitmu masih kurang ${formatIDR(shortfall)} (saldo realmu cuma ${formatIDR(realBalance)}), jadi "${parsed.title}" (${price}) beneran BELUM BISA dibeli! Kalau nabung ${formatIDR(dailySavePlan)}/hari, ±${daysToSave} hari lagi baru kebeli cash!`;
        }
      } else if (sim.verdict === 'safe') {
        replyText =
          persona === 'mentor'
            ? `Pembelian "${parsed.title}" (${price}) masih dalam batas aman. Sisa jatah harian Anda tetap positif.`
            : persona === 'bestie'
              ? `Yeay, aman kok bestie! 💖 Beli "${parsed.title}" (${price}) masih masuk budget harianmu. Pastikan emang bikin happy & kepake ya!`
              : `Oke deh, beli "${parsed.title}" (${price}) masih masuk akal. Gasken mumpung dompet masih napas, tapi jangan kalap abis ini ya!`;
      } else {
        replyText =
          persona === 'mentor'
            ? `Perhatian: membeli "${parsed.title}" (${price}) menurunkan batas harian Anda dari ${cur} menjadi ${next}/hari. Pertimbangkan urgensi barang ini.`
            : persona === 'bestie'
              ? `Hmm agak ngepres nih bestie 😅 Kalau beli "${parsed.title}" (${price}), jatah harianmu turun ke ${next}/hari. Yakin banget mau beli hari ini?`
              : `Waduh, red flag nih 🚩 Kalau maksa beli "${parsed.title}" (${price}), jatah harianmu nyungsep dari ${cur} jadi ${next}/hari. Gaya elite, ekonomi sulit nih ceritanya? 👀`;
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
          dailySavePlan,
          daysToSave,
        },
        literacyTip: pickRandom(MINI_LITERACY_TIPS),
        parsed,
        resolved: false,
      };
    }

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  }

  async function handleAddAsGoal(msg) {
    await db.goals.add({
      title: msg.parsed.title,
      targetAmount: msg.parsed.amount,
      savedAmount: 0,
    });

    setMessages((prev) => [
      ...prev.map((m) => (m.id === msg.id ? { ...m, resolved: true } : m)),
      {
        id: `b-goal-${Date.now()}`,
        sender: 'bot',
        text: `Mantap! "${msg.parsed.title}" (${formatIDR(msg.parsed.amount)}) udah aku masukin ke Celengan Target di tab Rencana. Semangat nabungnya! 🎯`,
      },
    ]);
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
        text:
          persona === 'mentor'
            ? `Transaksi "${msg.parsed.title}" (${price}) telah dicatat ke pengeluaran Anda.`
            : `Yaudah deh terserah sultan 🫡 "${msg.parsed.title}" (${price}) udah aku catat. Jangan lupa jaga jatah besok ya!`,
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
        text:
          persona === 'mentor'
            ? `Keputusan finansial yang bijak. Anda berhasil menghemat ${price}.`
            : `NAH GITU DONG! 🔥 Kamu baru aja nyelametin ${price} dari godaan checkout. Respect++!`,
      },
    ]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendUserQuery(input);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/60 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[85vh] sm:h-[620px] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900">
        {/* Header + Persona Switcher */}
        <header className="border-b border-slate-200 px-4 py-3 space-y-2.5 dark:border-white/10">
          <div className="flex items-center justify-between">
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
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold dark:bg-white/5">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => switchPersona(p.id)}
                className={`rounded-lg py-1 transition ${
                  persona === p.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-off-white'
                    : 'text-slate-500 dark:text-off-white/60'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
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
                            <p className="text-slate-500 dark:text-off-white/55">Duit kurang</p>
                            <p className="font-bold tabular-nums text-red-600 dark:text-overbudget">
                              {formatIDR(msg.sim.shortfall)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-sky-500/10 px-2.5 py-1.5">
                            <p className="text-sky-700 dark:text-sky-300">Estimasi nabung</p>
                            <p className="font-bold tabular-nums text-sky-800 dark:text-sky-200">
                              ±{msg.sim.daysToSave} hari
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
                          <span>Tukar {msg.sim.timeCost.formatted} waktu kerjamu!</span>
                        </p>
                      )}

                      {msg.literacyTip && (
                        <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 px-2.5 py-2 text-[11px] text-sky-900 dark:text-sky-200">
                          <strong>💡 Ilmu Duit:</strong> {msg.literacyTip}
                        </div>
                      )}

                      {!msg.resolved && (
                        <div className="flex gap-1.5 pt-1">
                          {msg.sim.cannotAfford ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSkipBuy(msg)}
                                className="flex-1 rounded-xl bg-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-300 dark:bg-white/10 dark:text-off-white"
                              >
                                Skip Dulu
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddAsGoal(msg)}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-safe px-2.5 py-1.5 text-[11px] font-semibold text-slate-dark hover:brightness-110"
                              >
                                <PiggyBank className="h-3.5 w-3.5" />
                                <span>Jadikan Target</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSkipBuy(msg)}
                                className="flex-1 rounded-xl bg-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-300 dark:bg-white/10 dark:text-off-white"
                              >
                                Gak Jadi 😇
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmBuy(msg)}
                                className="flex-1 rounded-xl bg-safe px-2.5 py-1.5 text-[11px] font-semibold text-slate-dark hover:brightness-110"
                              >
                                Tetap Beli 🔥
                              </button>
                            </>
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
              placeholder='Ketik "Roast Aku", "Cek Tagihan", atau "Sepatu 350rb"...'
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
