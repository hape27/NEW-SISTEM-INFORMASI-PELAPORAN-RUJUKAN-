# Penyiapan akun petugas WATKESREHAB BANTEN

## Prasyarat
- Migrasi `0001_initial_schema.sql` sudah dijalankan.
- Migrasi `0002_upt_team_access.sql` juga harus dijalankan di Supabase SQL Editor.
- Bucket Storage `rujukan-documents` harus tetap **Private**.
- Jangan pernah memasukkan `service_role` / secret key ke aplikasi, GitHub Pages, atau file `.env` yang di-commit.

## Membuat akun pertama Kanwil
1. Buka Supabase Dashboard → Authentication → Users → Add user.
2. Buat pengguna Kanwil menggunakan email dinas dan kata sandi sementara. Nonaktifkan public sign-up jika pengaturannya tersedia.
3. Salin UUID pengguna yang baru dibuat.
4. Jalankan SQL berikut di SQL Editor dengan mengganti UUID dan nama petugas:

```sql
insert into public.profiles (id, full_name, role, upt_name, active)
values ('GANTI-DENGAN-UUID-AUTH', 'Administrator Kanwil', 'kanwil_verifier', null, true);
```

## Membuat akun petugas UPT
1. Buat pengguna baru melalui Authentication → Users → Add user.
2. Salin UUID pengguna.
3. Jalankan SQL berikut dengan UUID, nama petugas, dan nama UPT yang persis sesuai daftar UPT aplikasi:

```sql
insert into public.profiles (id, full_name, role, upt_name, active)
values ('GANTI-DENGAN-UUID-AUTH', 'Nama Petugas', 'upt_operator', 'Lapas Kelas I Tangerang', true);
```

Nama UPT yang dapat dipakai:
- Lapas Kelas I Tangerang
- Lapas Perempuan Kelas IIA Tangerang
- Lapas Pemuda Kelas IIA Tangerang
- Lapas Kelas IIA Serang
- Lapas Kelas IIA Cilegon
- Lapas Kelas IIB Rangkasbitung
- Lapas Kelas IIB Serang
- Lapas Terbuka Kelas IIB Ciangir
- Rutan Kelas I Tangerang
- Rutan Kelas IIB Serang
- Rutan Kelas IIB Pandeglang
- Rutan Kelas IIB Rangkasbitung
- Bapas Kelas I Tangerang
- Bapas Kelas II Serang

## Catatan operasional
- Setiap petugas harus memiliki satu akun Auth dan satu baris profil aktif.
- Peran `kanwil_verifier` dapat melihat semua UPT, memverifikasi dokumen, dan mengelola profil.
- Peran `upt_operator` hanya dapat melihat dan mengelola data rujukan UPT yang ditetapkan pada profilnya.
- Pengguna yang dinonaktifkan: ubah `active = false` pada `public.profiles`.
- Untuk mengganti kata sandi, gunakan fitur reset password Supabase Auth.
- Jangan mengunggah dokumen medis ke Google Drive publik. Untuk PDF, gunakan bucket privat aplikasi.
