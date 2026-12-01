# Spendy — Local-First Finance PWA

> **Smart daily spending limit. 100% offline, zero login, anti-boncos.**

**Spendy** adalah aplikasi pencatat keuangan harian berbasis *Progressive Web App (PWA)* dengan arsitektur **100% Local-First**. Seluruh data tersimpan aman di penyimpanan perangkat pengguna (*IndexedDB*) tanpa server, tanpa login, dan siap digunakan dalam mode pesawat sekalipun.

---

## Fitur Utama

* **Dynamic Safe-to-Spend Engine:** Menghitung batas aman jajan harian secara otomatis dari sisa dana bebas dibagi sisa hari menuju tanggal gajian/reset (mendukung tanggal `31` untuk gajian akhir bulan otomatis).
* **Quick-Entry < 3 Detik (Regex Parser):** Catat pengeluaran cukup dalam satu baris (misal `"Kopi susu 22rb qris"` atau `"Parkir 5rb cash"`), otomatis mendeteksi nominal, kategori, dan sumber dompet.
* **Pemasukan Tambahan (`+income`):** Ketik awalan `+` (misal `"+500rb bonus"`) untuk langsung menambah dana bebas siklus berjalan.
* **Dompet & Pindah Saldo:** Kelola sumber dana (**Tunai**, **Bank**, **E-Wallet**, atau dompet custom) lengkap dengan fitur transfer/top-up antar dompet tanpa mengurangi jatah harian.
* **Simulator "Bisa Beli Nggak?" (*Impulse Check*):** Simulasikan dampak pembelian barang terhadap penurunan jatah harianmu sebelum *checkout*.
* **Time-Cost Reality Check:** Mengonversi nominal pengeluaran menjadi satuan jam/menit kerja berdasarkan profil penghasilanmu.
* **Silent Drain Radar & Grafik Harian:** Melacak kategori pengeluaran paling sering (*frequency-based*) serta grafik perbandingan batas harian vs realisasi 7 hari terakhir.
* **Streak Anti-Boncos & Quick-Tap Chips:** Penghitung hari berturut-turut aman dari overbudget serta tombol 1-tap dari transaksi rutinmu.
* **Mode Privasi & Tema Terang/Gelap:** Sensor saldo 1-tap (`Rp ••••••`) untuk tempat umum dan dukungan penuh *Dark / Light Mode*.
* **Backup & Restore (JSON & CSV):** Ekspor dan impor data kapan saja dengan opsi *Merge* atau *Replace*, serta ekspor CSV siap buka di Excel/Google Sheets.

---

## Tech Stack

* **UI Framework:** React + Vite
* **Styling:** Tailwind CSS v4
* **Local Database:** Dexie.js (IndexedDB wrapper) + `dexie-react-hooks`
* **Charts & Icons:** Chart.js (`react-chartjs-2`) & Lucide React
* **PWA & Offline:** `vite-plugin-pwa` (Workbox Service Worker + Web Manifest)

---

## Struktur Proyek

```text
Spendy/
├── public/
│   ├── icons/                  # Ikon PWA (192x192, 512x512, maskable)
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── ImpulseCheckModal.jsx
│   │   ├── OnboardingModal.jsx
│   │   ├── QuickInputBar.jsx
│   │   ├── SafeToSpendCard.jsx
│   │   ├── SettingsPanel.jsx
│   │   ├── SilentDrainCard.jsx
│   │   ├── TransactionList.jsx
│   │   └── WalletStrip.jsx
│   ├── db/
│   │   └── database.js         # Skema IndexedDB v2 (settings, transactions, wallets)
│   ├── utils/
│   │   ├── budgetEngine.js     # Safe-to-Spend, Streak, Wallet Balance, Impulse Check
│   │   ├── dataTransfer.js     # Export/Import JSON & Export CSV
│   │   ├── smartParser.js      # Regex nominal, kategori, +income, & walletHint
│   │   ├── coreEngine.test.js
│   │   └── dataTransfer.test.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── index.html
├── vite.config.js
└── package.json
```

---

## Menjalankan di Lokal

Pastikan **Node.js** (v20+) sudah terpasang. *(Catatan: pada PowerShell Windows yang memblokir skrip `.ps1`, gunakan `npm.cmd`)*.

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan mode development
npm run dev

# 3. Jalankan unit test
node --test src/utils/*.test.js

# 4. Build produksi & preview PWA (uji mode offline)
npm run build
npm run preview
```

---

## Deploy & Install di HP Android

1. Deploy ke **Netlify** atau **Vercel** dengan pengaturan:
   * **Build command:** `npm run build`
   * **Publish directory:** `dist`
2. Buka URL HTTPS hasil deploy di **Google Chrome Android**.
3. Ketuk menu **⋮** → **Install app** / **Tambahkan ke layar utama**.
4. Untuk pengguna dengan gajian akhir bulan, isi **Tanggal Reset / Gajian** dengan **`31`** agar sistem otomatis menyesuaikan tanggal 28/29/30/31 tiap bulan.

