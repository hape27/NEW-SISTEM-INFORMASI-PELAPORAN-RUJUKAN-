# Sistem Informasi Pelaporan Rujukan Pasien WBP — Kanwil Ditjenpas Banten

Aplikasi web React + Vite untuk pencatatan dan rekapitulasi rujukan pasien WBP.

## Menjalankan aplikasi
1. Install Node.js versi 18 atau lebih baru.
2. Clone repository ini.
3. Jalankan `npm install`.
4. Jalankan `npm run dev`.
5. Buka alamat lokal yang ditampilkan Vite.

## Fitur versi awal
- Dashboard ringkasan rujukan, rujukan darurat, rawat inap, dan kelengkapan dokumen.
- Input satu pasien per catatan dan daftar input bertahap.
- Data rujukan dengan pencarian dan filter bulan/UPT/status dokumen.
- Rekap UPT, rekap bulanan, statistik visual sederhana.
- Import CSV, export CSV, dan cetak laporan.
- Penyimpanan lokal pada browser perangkat menggunakan localStorage.

## Catatan penting tentang data
Versi awal ini menyimpan data di browser/perangkat yang digunakan. Data belum tersinkron antarpengguna atau antarperangkat dan belum dilindungi autentikasi server. Jangan gunakan data pasien/WBP nyata atau data sensitif pada versi uji ini. Tahap berikutnya adalah menghubungkan Supabase (database, autentikasi petugas, dan penyimpanan dokumen) sebelum digunakan secara operasional.

## Struktur
- `src/App.jsx` — antarmuka dan alur aplikasi
- `src/styles.css` — desain responsif
- `src/main.jsx` — entry point React

## Publikasi melalui GitHub Pages
Workflow otomatis sudah disiapkan. Di GitHub buka **Settings → Pages**, lalu pada **Build and deployment → Source** pilih **GitHub Actions**. Setelah itu setiap push ke branch `main` akan membangun dan menerbitkan aplikasi.

Alamat Pages yang diharapkan:
`https://hape27.github.io/NEW-SISTEM-INFORMASI-PELAPORAN-RUJUKAN-/`

Penerbitan pertama membutuhkan beberapa menit dan dapat dipantau melalui tab **Actions** di repository.
