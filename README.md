# Spendy — Local-First Finance PWA

> **Smart daily spending limit. 100% offline, zero login, anti-boncos.**

**Spendy** adalah aplikasi pencatat keuangan harian berbasis *Progressive Web App (PWA)* dengan arsitektur **100% Local-First**. Seluruh data tersimpan aman di penyimpanan perangkat pengguna (*IndexedDB*) tanpa server, tanpa login, dan siap digunakan dalam mode pesawat sekalipun.

---

## Fitur Utama

### 1. Tab **Home** (Aktivitas Harian)
* **Dynamic Safe-to-Spend Engine:** Menghitung batas aman jajan harian otomatis dari **total saldo real seluruh dompet** dibagi sisa hari menuju tanggal gajian/reset (mendukung tanggal `31` untuk gajian akhir bulan otomatis), lengkap dengan *progress bar* dan **Streak Anti-Boncos**.
* **Auto-Payday ke Dompet Pilihan:** Pengaturan siklus otomatis menambahkan dana bersih gaji (`Gaji - Alokasi Tagihan - Alokasi Tabungan`) ke dompet tujuan (misal `Bank`) setiap tanggal gajian tiba.
* **Quick-Entry < 3 Detik (Text & Voice):** Ketik 1 baris (misal `"Kopi susu 22rb qris"` atau `"Parkir 5rb cash"`), otomatis mendeteksi nominal, kategori, dan dompet—atau gunakan **tombol mikrofon** (*Web Speech API* `id-ID`) dan **Quick-Tap Chips** 1 ketukan.
* **Pemasukan Tambahan (`+income`):** Ketik awalan `+` (misal `"+500rb bonus"`) untuk langsung menambah dana bebas siklus berjalan.
* **Dompet & Pindah Saldo:** Kelola sumber dana (**Tunai**, **Bank**, **E-Wallet**, atau dompet custom) lengkap dengan fitur transfer/top-up antar dompet tanpa mengurangi jatah harian.
* **Simulator "Cek Beli?" (*Impulse Check*):** Simulasikan dampak pembelian barang terhadap penurunan jatah harianmu dan estimasi jam kerja (*Time-Cost*) sebelum *checkout*.
* **Riwayat Pintar:** Pengelompokan **Hari Ini / Kemarin / Sebelumnya**, ikon warna per kategori, pencarian & filter kategori, edit/hapus transaksi, serta **Undo Toast**.

### 2. Tab **Rencana** (Perencanaan & Patungan)
* **Checklist Tagihan Wajib:** Catat daftar tagihan bulanan (Kos, WiFi, Listrik) dan tandai status lunas.
* **Langganan Otomatis:** Daftarkan pengeluaran berulang agar otomatis tercatat saat tanggal tagihan tiba.
* **Celengan Target (*Sinking Fund*):** Buat target tabungan/wishlist dengan *progress bar* dan tombol tambah cepat (`+25rb` / `+50rb`).
* **Split Bill Cepat:** Kalkulator patungan (termasuk pajak/service) yang langsung mencatat bagian Anda saja ke transaksi.

### 3. Tab **Analitik** (Insight & Rapor)
* **Silent Drain Radar:** Melacak kategori pengeluaran paling sering (*frequency-based*) untuk mendeteksi kebocoran kecil.
* **Grafik Perbandingan Harian:** Grafik batang 7 hari terakhir (pengeluaran aktual vs batas harian) menggunakan Chart.js.
* **Batas Anggaran Kategori & Riwayat Bulanan:** Memantau progres limit per kategori dan perbandingan pengeluaran antar bulan.
* **Kartu Rapor Siklus (*Spendy Wrapped*):** Membuat gambar PNG ringkasan siklus siap simpan atau *share* via *Web Share API*.

### 4. Tab **Atur** & Kontrol Cepat
* **Pengaturan Siklus & Time-Cost:** Ubah gaji siklus, alokasi tagihan, alokasi tabungan, tanggal reset, profil waktu kerja, serta dompet tujuan gajian otomatis.
* **Backup & Restore (JSON & CSV):** Ekspor dan impor seluruh data (`settings`, `wallets`, `transactions`, `bills`, `recurring`, `goals`) dengan opsi *Merge* atau *Replace*, serta ekspor CSV untuk Excel/Google Sheets.
* **Keamanan & Kenyamanan:** **Kunci PIN lokal** (4–6 digit ter-*hash* SHA-256), **Pengingat Catat Harian** (*Notification API*), **Mode Privasi 1-Tap** (`Rp ••••••`), dan **Dark / Light Mode**.

---

## Tech Stack

* **UI Framework:** React + Vite
* **Styling:** Tailwind CSS v4
* **Local Database:** Dexie.js (IndexedDB wrapper v3) + `dexie-react-hooks`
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
│   │   ├── PinLockScreen.jsx
│   │   ├── PlannerTab.jsx
│   │   ├── QuickInputBar.jsx
│   │   ├── SafeToSpendCard.jsx
│   │   ├── SettingsPanel.jsx
│   │   ├── SilentDrainCard.jsx
│   │   ├── TransactionList.jsx
│   │   └── WalletStrip.jsx
│   ├── db/
│   │   └── database.js         # Skema IndexedDB v3 (settings, transactions, wallets, bills, recurring, goals)
│   ├── utils/
│   │   ├── budgetEngine.js     # Safe-to-Spend, Streak, Wallet Balance, Impulse Check, Split Bill
│   │   ├── dataTransfer.js     # Export/Import JSON & Export CSV
│   │   ├── pinLock.js          # Hash SHA-256 PIN lokal
│   │   ├── smartParser.js      # Regex nominal, kategori, +income, & walletHint
│   │   ├── wrappedCard.js      # Generator kartu PNG Spendy Wrapped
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
