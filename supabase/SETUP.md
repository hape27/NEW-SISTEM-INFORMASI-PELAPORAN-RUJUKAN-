# Backend Supabase — WATKESREHAB BANTEN

## Status
Fondasi database dan kebijakan akses disiapkan untuk model:
- Operator UPT: membuat/mengelola laporan milik UPT yang ditugaskan dan mengunggah dokumen.
- Verifikator Kanwil: melihat seluruh UPT, memeriksa dokumen, memberi status terverifikasi/perlu perbaikan, dan mengelola profil pengguna.
- File PDF berada di bucket privat, bukan tautan publik.

## Menyiapkan proyek Supabase
1. Buat proyek baru di https://supabase.com/dashboard.
2. Pilih region terdekat yang tersedia dan simpan password database di tempat aman.
3. Buka SQL Editor, pilih New query, lalu jalankan seluruh isi `supabase/migrations/0001_initial_schema.sql`.
4. Buka Project Settings → API. Salin Project URL dan anon/public key.
5. Jangan pernah menyalin service_role key ke frontend, GitHub Pages, atau percakapan. Jangan jadikan bucket dokumen publik.
6. Buat pengguna melalui Authentication → Users (undangan/email sesuai kebijakan instansi). Pendaftaran publik tidak diaktifkan.
7. Setelah pengguna dibuat, ambil UUID pengguna dari Authentication → Users, lalu daftarkan profil melalui SQL Editor:

```sql
insert into public.profiles (id, full_name, role, upt_name)
values
  ('UUID-AKUN-OPERATOR-UPT', 'Nama Petugas UPT', 'upt_operator', 'Nama UPT persis sesuai daftar'),
  ('UUID-AKUN-VERIFIKATOR', 'Nama Verifikator Kanwil', 'kanwil_verifier', null);
```

Ganti UUID, nama, dan UPT dengan data sebenarnya. Jalankan satu baris untuk setiap pengguna. Role hanya boleh `upt_operator` atau `kanwil_verifier`.

## Struktur data
- `profiles`: identitas, peran, dan penugasan UPT.
- `referrals`: data pokok rujukan dan payload untuk mempertahankan kolom aplikasi lama.
- `referral_documents`: enam kategori dokumen, lokasi file privat atau tautan HTTPS, serta status verifikasi.
- `audit_logs`: riwayat perubahan data dan dokumen.
- Storage bucket `rujukan-documents`: privat, PDF saja, batas 15 MB per file.

Kategori dokumen:
1. Surat pengantar rujukan
2. Surat jawaban rumah sakit
3. Resume medis
4. Bukti pelayanan rumah sakit
5. Surat keterangan kembali ke Lapas/Rutan
6. Dokumen kematian (jika ada)

Status dokumen: `belum_diunggah`, `menunggu_verifikasi`, `terverifikasi`, `perlu_perbaikan`.

## Aturan akses penting
- Operator UPT hanya dapat mengakses laporan sesuai `upt_name` pada profilnya.
- Verifikator Kanwil dapat mengakses seluruh laporan dan dokumen.
- File disimpan privat dan dibaca melalui sesi pengguna yang terautentikasi.
- Tautan Google Drive yang ditempelkan tetap merupakan tautan eksternal; jangan gunakan setelan “siapa saja yang memiliki link”. Utamakan unggah PDF ke bucket privat.
- Audit log mencatat perubahan pada tabel laporan dan dokumen.

## Langkah integrasi aplikasi berikutnya
Setelah proyek Supabase dibuat, frontend perlu dihubungkan menggunakan Project URL dan anon/public key melalui GitHub Actions Secrets:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Anon key memang dipakai oleh frontend, tetapi keamanan tetap bergantung pada RLS dan bucket privat. Jangan pernah menambahkan service_role key ke variabel `VITE_*`.

Integrasi frontend berikutnya mencakup login Supabase, pemuatan/simpan data lintas perangkat, unggah/lihat/ganti/hapus PDF, tautan Drive, antrean verifikasi Kanwil, dan migrasi data lama dari browser. Data lokal yang sudah ada harus diekspor dan dicadangkan sebelum migrasi.
