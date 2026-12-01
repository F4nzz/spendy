# Roadmap Pengembangan: Spendy (Local-First Finance PWA)

Dokumen ini merupakan panduan eksekusi bertahap berdasarkan [spesifikasi_aplikasi_spendy_pwa.md](./spesifikasi_aplikasi_spendy_pwa.md). Setiap fase disusun agar fitur inti dapat diuji lebih awal (*incremental*) dan siap digunakan secara *offline*.

---

## Fase 0: Inisialisasi Proyek & Tooling
**Tujuan:** Menyiapkan fondasi proyek React + Vite + Tailwind CSS + Dexie.js sesuai struktur folder pada spesifikasi.

* [x] Inisialisasi proyek Vite (`React` + JavaScript/JSX) di folder `Spendy/`.
* [x] Instalasi dependensi utama:
  * `dexie` & `dexie-react-hooks` (IndexedDB wrapper & reactive query)
  * `lucide-react` (ikon ringan)
  * `chart.js` & `react-chartjs-2` (grafik analitik)
  * `tailwindcss` (styling *mobile-first*)
  * `vite-plugin-pwa` (devDependency untuk Service Worker & Web Manifest)
* [x] Setup struktur direktori `src/components/`, `src/db/`, `src/utils/`, dan `public/icons/`.
* [x] Konfigurasi tema dasar di `src/index.css` (warna *Slate Dark* `#0F172A`, *Clean Off-White* `#F8FAFC`, serta token warna status `#10B981`, `#F59E0B`, `#EF4444`).

**Checklist Selesai:** `npm run dev` berjalan normal tanpa error dan Tailwind CSS aktif.

---

## Fase 1: Database Lokal & Onboarding
**Tujuan:** Data siklus pengguna tersimpan aman di IndexedDB sejak pertama kali aplikasi dibuka.

* [x] Buat `src/db/database.js` menggunakan Dexie.js:
  * Tabel `settings` (`id`, `cycleBudget`, `fixedBills`, `savingsTarget`, `resetDate`, `cycleStartDate`, `workDaysPerMonth`, `workHoursPerDay`, `hourlyRate`, `currency`).
  * Tabel `transactions` (`++id`, `rawText`, `title`, `amount`, `category`, `type`, `createdAt`).
* [x] Panggil `navigator.storage.persist()` saat inisialisasi jika didukung browser.
* [x] Bangun `src/components/OnboardingModal.jsx`:
  * Form input: Saldo Bersih Awal, Total Tagihan Wajib, Target Tabungan, Tanggal Reset/Gajian (`1–31`), dan Profil Waktu Kerja (opsional).
  * Hitung otomatis `cycleStartDate` dan `hourlyRate` saat menyimpan ke `settings`.
* [x] Tampilkan `OnboardingModal` otomatis di `App.jsx` jika tabel `settings` masih kosong.

**Checklist Selesai:** Mengisi onboarding lalu me-refresh browser tetap mempertahankan data di IndexedDB (cek lewat Chrome DevTools -> Application -> IndexedDB).

---

## Fase 2: Core Engine (`budgetEngine.js` & `smartParser.js`)
**Tujuan:** Memastikan seluruh logika perhitungan uang dan pemecah teks transaksi akurat sebelum ditempel ke UI.

* [x] Bangun `src/utils/budgetEngine.js`:
  * Hitung `Dana Bebas Awal = cycleBudget - fixedBills - savingsTarget`.
  * Hitung `Sisa Hari` menuju `resetDate` berikutnya (inklusif hari ini).
  * Hitung `Jatah Awal Hari Ini` berdasarkan pengeluaran sebelum hari ini, lalu `Sisa Jatah Hari Ini = Jatah Awal Hari Ini - Pengeluaran Hari Ini`.
  * Tentukan status (`safe` $\ge 20\%$, `warning` $< 20\%$, `overbudget` $< 0$) beserta *microcopy* Gen Z-friendly.
  * Fungsi konversi **Time-Cost** (`amount / hourlyRate` dalam satuan jam kerja).
* [x] Bangun `src/utils/smartParser.js`:
  * Ekstraksi nominal dengan akhiran `k`, `rb`, `ribu`, `jt`, `juta`, dan angka polos (`25000`, `25.000`).
  * Ekstraksi `title` (sisa teks setelah nominal dihapus).
  * Deteksi kategori otomatis berbasis kata kunci (*Makan & Minum*, *Transportasi*, *Belanja*, *Hiburan*, *Lainnya*).
* [x] Uji berbagai variasi input (misal: `"Kopi susu 22rb"`, `"Bensin 30k"`, `"Nasi padang 25.000"`, `"15rb parkir"`).

**Checklist Selesai:** Fungsi `budgetEngine` dan `smartParser` mengembalikan output yang konsisten untuk semua kasus uji normal maupun *edge case* (misal nominal `0`, hari terakhir siklus, atau *overbudget*).

---

## Fase 3: Dashboard Utama, Quick-Entry & Riwayat Transaksi
**Tujuan:** Alur utama mencatat pengeluaran < 3 detik dan melihat sisa jatah harian berjalan mulus di layar HP.

* [x] Bangun `src/components/SafeToSpendCard.jsx`:
  * Menampilkan nominal **Sisa Jatah Hari Ini** secara dominan.
  * Warna kartu dan *microcopy* berubah dinamis sesuai status (`safe` / `warning` / `overbudget`).
  * Menampilkan ringkasan kecil sisa hari menuju gajian dan *Time-Cost* hari ini.
* [x] Bangun `src/components/QuickInputBar.jsx` (menempel di area jangkauan ibu jari di bawah layar):
  * Preview hasil parsing secara *real-time* saat mengetik (nominal, kategori terdeteksi, dan estimasi *Time-Cost*).
  * *Chip* tombol koreksi cepat untuk mengganti kategori sebelum/sesudah submit.
* [x] Bangun `src/components/TransactionList.jsx`:
  * Daftar transaksi hari ini & siklus aktif menggunakan `useLiveQuery` dari Dexie.
  * Fitur **Edit** dan **Hapus** transaksi dengan pembaruan *Safe-to-Spend* secara instan.

**Checklist Selesai:** User bisa mengetik `"Kopi 22rb"`, menekan Enter, dan langsung melihat saldo `SafeToSpendCard` berkurang serta item muncul di `TransactionList`.

---

## Fase 4: Analitik ("Silent Drain" Radar) & Manajemen Siklus
**Tujuan:** Memberikan insight kebocoran finansial berdasarkan frekuensi dan memastikan siklus reset berjalan rapi.

* [x] Bangun `src/components/SilentDrainCard.jsx`:
  * Agregasi **Top Frequent Expenses** berdasarkan frekuensi transaksi terbanyak pada siklus berjalan (contoh: *"Makan & Minum: 14x — Total Rp 280.000"*).
  * Grafik batang **Perbandingan Harian** (batas *Safe-to-Spend* vs pengeluaran aktual) menggunakan Chart.js.
* [x] Tambahkan navigasi tab sederhana di `App.jsx` (*Home*, *Analitik*, *Pengaturan*).
* [x] Tambahkan halaman/modal **Pengaturan Siklus** untuk mengubah `cycleBudget`, `fixedBills`, `savingsTarget`, `resetDate`, dan profil jam kerja.
* [x] Implementasikan deteksi pergantian siklus otomatis saat tanggal saat ini melewati `resetDate` (memperbarui `cycleStartDate` tanpa menghapus arsip transaksi lama).

**Checklist Selesai:** Tab Analitik menampilkan kategori paling sering dan grafik harian dengan data real dari IndexedDB.

---

## Fase 5: Portabilitas Data (Backup & Restore)
**Tujuan:** Pengguna dapat mencadangkan dan memulihkan datanya kapan saja tanpa server.

* [x] Bangun `src/utils/dataTransfer.js`:
  * **Export JSON:** Unduh `settings` + `transactions` sebagai `spendy-backup-YYYY-MM-DD.json`.
  * **Import JSON:** Validasi struktur JSON terlebih dahulu, lalu berikan dialog pilihan **Timpa (*Replace*)** atau **Gabung (*Merge*)**.
  * **Export CSV:** Konversi riwayat transaksi menjadi file `.csv` yang rapi untuk Excel/Google Sheets.
* [x] Tambahkan tombol Export/Import di tab Pengaturan serta pengingat *backup* berkala (khususnya untuk pengguna iOS).

**Checklist Selesai:** Data yang di-export ke JSON bisa di-import kembali setelah database lokal dibersihkan, dan CSV terbuka rapi di spreadsheet.

---

## Fase 6: PWA, Offline Testing & Deployment
**Tujuan:** Spendy bisa di-install di HP (*Add to Home Screen*) dan berfungsi 100% tanpa koneksi internet.

* [x] Siapkan aset ikon di `public/icons/` (`192x192`, `512x512`, dan versi `maskable`) serta `favicon.svg`.
* [x] Konfigurasi `VitePWA` di `vite.config.js` (nama aplikasi, warna tema `#0F172A`, `display: "standalone"`, dan *precache* aset statis via Workbox).
* [x] Build produksi (`npm run build` menghasilkan `dist/sw.js` & `dist/manifest.webmanifest` dengan 13 entri precache).
* [x] Uji mode *Offline* & audit PWA Lighthouse via `npm run preview` di Chrome DevTools (Network -> Offline).
* [x] Deploy ke hosting statis (Vercel / Netlify / Cloudflare Pages).

**Checklist Selesai:** Aplikasi lulus audit PWA installable, berjalan normal dalam mode pesawat (*offline*), dan siap digunakan harian.

