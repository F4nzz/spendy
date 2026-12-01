# Product & Technical Specification: Spendy (Local-First Finance PWA)

## 1. Ringkasan Produk & Brand Identity

* **Nama Aplikasi:** Spendy
* **Tagline:** *"Smart daily spending limit. 100% offline, zero login, anti-boncos."*
* **Platform:** Progressive Web App (PWA) — Dapat diakses melalui browser desktop maupun di-install sebagai aplikasi native di Android/iOS (*Add to Home Screen*).
* **Arsitektur Data:** 100% Local-First (Offline-First). Tidak memerlukan backend, server, maupun login akun. Seluruh data tersimpan aman di penyimpanan perangkat pengguna (*IndexedDB*).
* **Target Pengguna:** Gen Z, mahasiswa, dan pekerja muda yang ingin mengontrol pengeluaran harian secara instan tanpa kerumitan *budgeting* tradisional serta menjaga privasi data finansial.

### Desain Sistem & Identitas Visual (UI/UX)
* **Gaya Desain:** Minimalis, *mobile-first*, dan *thumb-friendly* (navigasi serta input utama berada di area jangkauan ibu jari).
* **Palet Warna:**
  * **Background Utama:** `#0F172A` (*Slate Dark* — modern & nyaman di mata) atau `#F8FAFC` (*Clean Off-White* untuk mode terang).
  * **Aman (*Safe*):** `#10B981` (*Emerald Green*) — Jatah harian masih mencukupi.
  * **Menipis (*Warning*):** `#F59E0B` (*Amber*) — Sisa jatah harian di bawah 20%.
  * **Melewati Batas (*Overbudget*):** `#EF4444` (*Coral Red*) — Pengeluaran hari ini melampaui batas harian.
* **Microcopy / Tone of Voice (Gen Z Friendly):**
  * *Status Aman:* "Aman banget! Hari ini masih bisa jajan **Rp 65.000**"
  * *Status Menipis:* "Rem dikit, sisa jatah hari ini tinggal **Rp 12.000**"
  * *Status Overbudget:* "Waduh, jajan hari ini kelewat batas. Jatah besok otomatis disesuaikan ya!"

## 2. Nilai Pembeda Utama (Unique Selling Propositions)

1. **Dynamic "Safe-to-Spend" Engine:** Menghitung batas aman pengeluaran harian secara otomatis berdasarkan sisa saldo bebas dibagi sisa hari menuju tanggal gajian berikutnya.
2. **1-Line Smart Text Parser (Regex-Based):** Input transaksi secepat mengirim pesan singkat (contoh: `"Kopi susu 22rb"` atau `"Bensin 30k"`), yang otomatis memecah nominal, kategori, dan catatan secara lokal tanpa internet.
3. **Time-Cost Reality Check:** Mengonversi nominal pengeluaran menjadi satuan "jam kerja" berdasarkan profil gaji pengguna untuk menekan belanja impulsif (*impulsive buying*).
4. **Silent Drain Detector:** Mengidentifikasi kebocoran keuangan berdasarkan **frekuensi** transaksi berulang, bukan hanya nominal terbesar.

## 3. Fitur Utama & Spesifikasi Fungsional

### A. Onboarding & Pengaturan Siklus (Initial Setup)
Saat pertama kali membuka **Spendy**, pengguna mengisi parameter dasar:
* **Saldo Bersih Awal / Pemasukan Siklus:** Total dana yang dialokasikan untuk periode berjalan.
* **Total Tagihan Wajib (Fixed Bills):** Biaya tetap (kos, cicilan, listrik, kuota) yang langsung dikunci agar tidak terpakai untuk jajan.
* **Target Tabungan:** Nominal yang langsung disisihkan di awal siklus.
* **Tanggal Reset / Gajian:** Tanggal siklus berikutnya (misal: setiap tanggal 25).
* **Profil Waktu Kerja (Opsional):** Jumlah hari kerja dan jam kerja per hari untuk mengaktifkan kalkulator *Time-Cost*.

### B. Dashboard Utama (Home Screen)
* **Hero Card — Safe-to-Spend Hari Ini:**
  * Menampilkan nominal besar sisa batas aman jajan hari ini.
  * **Logika Kalkulasi Harian:**
    * $\text{Dana Bebas Awal} = \text{cycleBudget} - \text{fixedBills} - \text{savingsTarget}$
    * $\text{Jatah Awal Hari Ini} = \frac{\text{Dana Bebas Awal} - \text{Total Pengeluaran Sebelum Hari Ini}}{\text{Sisa Hari Menuju Tanggal Reset (termasuk hari ini)}}$
    * $\text{Sisa Jatah Hari Ini} = \text{Jatah Awal Hari Ini} - \text{Pengeluaran Hari Ini}$
  * Warna kartu berubah dinamis berdasarkan rasio `Sisa Jatah Hari Ini` terhadap `Jatah Awal Hari Ini`:
    * **Hijau (Aman):** Sisa $\ge 20\%$.
    * **Kuning (Menipis):** Sisa $< 20\%$ dan $\ge 0$.
    * **Merah (Overbudget):** Sisa $< 0$ (defisit hari ini otomatis mengurangi jatah hari-hari berikutnya mulai besok).
* **Time-Cost Subtitle:** Menampilkan informasi kecil di bawah input atau transaksi (misal: *"Rp 50.000 = 1,4 jam kerjamu"*).

### C. Quick-Entry Input & Riwayat Transaksi (Pencatatan < 3 Detik)
* Kolom input tunggal di bagian bawah layar (fokus pada pencatatan pengeluaran/`expense` untuk menjaga kecepatan).
* **Logika Parser (Regex Lokal):**
  * Mendeteksi akhiran nominal: `k`, `rb`, `ribu`, `jt`, `juta`, atau angka polos (`25000`, `25.000`).
  * Mendeteksi kata kunci kategori otomatis (contoh: *"kopi, makan, nasi, bakso"* $\rightarrow$ **Makan & Minum**; *"bensin, parkir, gojek, grab"* $\rightarrow$ **Transportasi**).
  * Menyediakan *chip* tombol koreksi cepat jika pengguna ingin mengubah kategori secara manual.
* **Manajemen Transaksi (`TransactionList`):** Pengguna dapat **mengedit** nominal/kategori atau **menghapus** transaksi yang salah catat, dan kalkulasi *Safe-to-Spend* akan otomatis diperbarui.

### D. Analitik & "Silent Drain" Radar
* **Top Frequent Expenses:** Mengurutkan pengeluaran berdasarkan jumlah transaksi terbanyak dalam satu siklus (misal: *"Jajan Minuman: 14x transaksi — Total Rp 280.000"*).
* **Perbandingan Harian:** Grafik batang sederhana yang membandingkan batas *Safe-to-Spend* harian dengan realisasi pengeluaran aktual.

### E. Manajemen Data & Privasi (Backup & Restore)
* **Export JSON:** Mengunduh seluruh database lokal sebagai file cadangan terstruktur (`spendy-backup-YYYY-MM-DD.json`).
* **Import JSON:** Memvalidasi struktur file cadangan terlebih dahulu sebelum memulihkan data, dengan pilihan **Timpa (*Replace*)** seluruh data lokal atau **Gabung (*Merge*)** transaksi.
* **Export CSV:** Mengonversi riwayat transaksi menjadi tabel rapi untuk dibuka di Microsoft Excel atau Google Sheets.
* **Ketahanan Penyimpanan Lokal:** Aplikasi memanggil `navigator.storage.persist()` (jika didukung browser) dan menampilkan pengingat *backup* berkala, terutama bagi pengguna iOS Safari agar data *IndexedDB* tidak terhapus oleh sistem.

## 4. Rekomendasi Tech Stack

| Lapisan | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Framework UI** | **React** (via **Vite**) | Ringan, cepat, ekosistem matang, dan mudah dikonfigurasi untuk PWA. |
| **Styling** | **Tailwind CSS** | Mempercepat pembuatan antarmuka responsif (*mobile-first*). |
| **Local Database** | **Dexie.js** (Wrapper *IndexedDB*) | Mampu menyimpan ribuan transaksi secara terstruktur dan lebih aman dibanding *LocalStorage*. |
| **PWA & Offline** | **vite-plugin-pwa** (Workbox) | Otomatis menghasilkan *Service Worker* dan *Web Manifest* agar **Spendy** bisa di-install di HP. |
| **Icons & Charts** | **Lucide React** & **Chart.js** | Ikon modern yang ringan dan grafik visual yang mudah dikustomisasi. |

## 5. Struktur Folder Proyek (Project Architecture)

```text
Spendy/
├── public/
│   ├── icons/                  # Ikon PWA Spendy (192x192, 512x512, maskable)
│   └── favicon.ico
├── src/
│   ├── components/             # Komponen UI reusable
│   │   ├── SafeToSpendCard.jsx # Kartu utama kalkulasi jatah harian
│   │   ├── QuickInputBar.jsx   # Kotak input cepat berbasis text parser
│   │   ├── TransactionList.jsx # Daftar riwayat transaksi harian
│   │   ├── SilentDrainCard.jsx # Analitik kebocoran frekuensi tinggi
│   │   └── OnboardingModal.jsx # Form setup siklus gaji awal
│   ├── db/
│   │   └── database.js         # Konfigurasi skema IndexedDB (Dexie.js)
│   ├── utils/
│   │   ├── smartParser.js      # Logika Regex pemecah teks transaksi
│   │   ├── budgetEngine.js     # Rumus kalkulasi Safe-to-Spend & Time-Cost
│   │   └── dataTransfer.js     # Fungsi Export/Import JSON & Export CSV
│   ├── App.jsx                 # Layout utama & navigasi tab sederhana
│   ├── main.jsx                # Entry point & registrasi Service Worker
│   └── index.css               # Konfigurasi Tailwind CSS
├── index.html
├── vite.config.js              # Konfigurasi Vite + VitePWA
└── package.json
```

## 6. Skema Database Lokal (IndexedDB via Dexie.js)

### Tabel 1: `settings` (Konfigurasi Siklus Aktif)
```json
{
  "id": 1,
  "cycleBudget": 3000000,
  "fixedBills": 1000000,
  "savingsTarget": 500000,
  "resetDate": 25,
  "cycleStartDate": "2026-11-25",
  "workDaysPerMonth": 22,
  "workHoursPerDay": 8,
  "hourlyRate": 17045,
  "currency": "IDR"
}
```
> *Catatan:* `cycleStartDate` menandai awal siklus aktif untuk memfilter transaksi periode berjalan dan mendeteksi kapan siklus baru dimulai saat melewati `resetDate`. `hourlyRate` dihitung otomatis dari `cycleBudget / (workDaysPerMonth * workHoursPerDay)` (opsional, dapat diisi manual).

### Tabel 2: `transactions` (Riwayat Transaksi)
```json
{
  "id": 101,
  "rawText": "Kopi susu gula aren 22k",
  "title": "Kopi susu gula aren",
  "amount": 22000,
  "category": "Makan & Minum",
  "type": "expense",
  "createdAt": "2026-12-01T08:30:00.000Z"
}
```
> *Catatan:* Pada MVP, seluruh entri cepat bertipe `"expense"`; field `type` disiapkan untuk mendukung ekstensi pemasukan tambahan (`"income"`) di versi berikutnya.

## 7. Tahapan Pengembangan (Vibe Coding Roadmap)

1. **Fase 1 — Setup & Database:** Inisialisasi proyek Vite + Tailwind + Dexie.js, lalu buat halaman *Onboarding* untuk menyimpan pengaturan siklus ke *IndexedDB*.
2. **Fase 2 — Core Engine & Quick Input:** Bangun `smartParser.js` dan `budgetEngine.js`, lalu hubungkan ke `SafeToSpendCard` dan `QuickInputBar`.
3. **Fase 3 — Analitik & Data Portability:** Tambahkan tab statistik (*Silent Drain*) dan fitur *Export/Import JSON & CSV*.
4. **Fase 4 — PWA & Deployment:** Konfigurasi `vite-plugin-pwa`, uji coba mode pesawat (*offline test*) di Chrome DevTools, dan deploy ke Vercel/Netlify.