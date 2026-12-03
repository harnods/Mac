---
title: Pemecahan masalah
description: Solusi untuk masalah umum seperti gagal masuk, layar No access, menu hilang, crew tidak bisa clock in, unggahan gagal, dan nama ganda.
---
# Pemecahan masalah

## Tentang halaman ini

Setiap bagian di bawah membahas satu masalah, berisi apa yang Anda lihat di layar dan apa yang harus dilakukan. Pesan dikutip sebagaimana tampil di aplikasi. Beberapa pesan di aplikasi crew berbahasa Indonesia. Untuk pertanyaan umum, lihat [FAQ](/help-center/faq).

## Anda tidak bisa masuk

**Yang Anda lihat**

Pesan merah di atas formulir masuk setelah Anda memilih **Sign in**, atau "You must fill in email" atau "You must fill in password" di bawah kolom.

**Yang harus dilakukan**

1. Periksa apakah email salah ketik. Anda masuk dengan login email, yang bisa berbeda dari email kontak Anda.
2. Periksa password. Pilih **Show** di kolomnya untuk melihat apa yang Anda ketik.
3. Jika Anda lupa password, minta seseorang dengan izin **Manage roles** untuk meresetnya: **HR**, **Settings**, **Users**, menu aksi pada baris Anda, **Reset password**. Lihat [Pengguna dan role](/help-center/users-and-roles).
4. Jika Anda pemilik akun dan tidak bisa masuk, hubungi Superp. Password pemilik tidak bisa direset dari halaman **Users**.

## "This account is no longer active"

**Yang Anda lihat**

"This account is no longer active. Ask an admin if you think this is a mistake."

**Yang harus dilakukan**

Pesan ini muncul dalam dua keadaan:

- **Akses dicabut** di halaman **Users**. Untuk pengguna yang bukan crew, tambahkan lagi dengan **New user** dan email yang sama. Untuk crew, buka profil crew mereka lalu pilih **Grant access**.
- **Crew sudah keluar.** Crew yang mengundurkan diri dan sudah melewati hari terakhirnya, atau yang ditandai tidak aktif, tidak bisa lagi masuk. Jika itu keliru, buka crew di **HR**, **Crew**, pilih **Actions**, lalu **Mark as active**. Lihat [Crew](/help-center/crew).

## Layar "No access" setelah masuk

**Yang Anda lihat**

Pesan satu halaman penuh: "Your account doesn't have access to any app yet. Ask an admin to grant you access." Anda otomatis dikeluarkan dan bisa memilih **Back to sign in**.

**Yang harus dilakukan**

Akun ini bukan crew, dan rolenya tidak bisa memakai back office. Minta seseorang dengan **Manage roles** melakukan salah satu dari ini:

1. Ubah role pengguna ke role yang memiliki akses back office: **HR**, **Settings**, **Users**, lalu kolom **Role**.
2. Atau buka rolenya di **Roles & permissions** lalu aktifkan **Back office**.

## Halaman menampilkan "No access" atau "You don't have permission to view the data"

**Yang Anda lihat**

- "No access" dengan "Your role can't manage roles. Ask an admin for access." di **Users** atau **Roles & permissions**.
- "No access" di laporan Attendance.
- "You don't have permission to view the data" sebagai pengganti daftar.

**Yang harus dilakukan**

Role Anda tidak memiliki suatu izin. Minta seseorang dengan **Manage roles** untuk membuka role Anda dan mencentangnya:

- **Users** dan **Roles & permissions** memerlukan **Manage roles** di baris **Settings**.
- Daftar yang menampilkan "You don't have permission to view the data" memerlukan **View** untuk modul itu. Ini terjadi saat role memiliki **Add** tanpa **View**.

## Item menu tidak muncul

**Yang Anda lihat**

Halaman yang dipakai rekan Anda tidak ada di menu kiri Anda, atau **HR** tidak ada di rail.

**Yang harus dilakukan**

1. Periksa rolenya. Item menu disembunyikan jika role tidak bisa melihat atau menambah di modul tersebut. **HR** hanya muncul di rail untuk role dengan **View** atau **Add** di bawah **Employees**.
2. Super admin bisa memastikannya dengan **View as** di menu akun, lalu memperbaiki izin role tersebut.
3. Jika **Recruitment** atau halaman **Telegram** di bawah Purchasing tidak muncul bagi semua orang, termasuk pemilik, modulnya tidak aktif. Keduanya modul tambahan. Minta Superp untuk mengaktifkannya.

## Crew tidak bisa clock in

**Yang Anda lihat**

Pesan di aplikasi crew saat crew mengetuk clock in. Cari pesannya di bawah.

**Yang harus dilakukan**

- **"Clock in/out hanya bisa saat terhubung ke wifi toko."** Ponsel tidak terhubung ke jaringan toko. Minta crew terhubung ke wifi toko. Jika sudah terhubung tetapi tetap gagal, alamat internet Anda mungkin berubah: di **HR**, pilih **Settings**, **Attendance** lalu perbarui **IP address or CIDR range** di bawah **Allowed network**.
- **"Aktifkan izin lokasi (GPS) untuk clock in/out."** Ponsel tidak membagikan lokasinya. Minta crew mengizinkan akses lokasi untuk browser lalu coba lagi.
- **Pesan bahwa crew berjarak sekian meter dari toko.** Ponsel berada di luar radius yang diizinkan. Minta crew mendekat. Jika mereka sudah di dalam kafe, periksa **Latitude**, **Longitude**, dan **Radius** di bawah **GPS location** pada pengaturan kehadiran.
- **"Clock in paling awal jam ..." atau "Clock in paling akhir jam ..."** Crew berada di luar jendela waktu clock in. Sesuaikan **From** dan **Until** di bawah **Limit clock-in time**, atau tambahkan sendiri data kehadirannya.
- **"Kamu tidak dijadwalkan kerja hari ini."** Crew tidak memiliki shift kerja di jadwal hari ini. Tambahkan shift di [Jadwal](/help-center/schedule), lalu minta mereka mencoba lagi.
- **"No crew profile linked to this account."** Login ini milik pengguna yang bukan crew, jadi tidak ada yang bisa di-clock in.

Lihat [Kehadiran](/help-center/attendance) untuk pengaturannya dan cara menambahkan data secara manual, serta [Aplikasi crew](/help-center/crew-app) untuk sisi crew.

## Unggahan gagal

**Yang Anda lihat**

Pesan di bawah kolom unggah, seperti "This file type is not supported", "Image must be under 5MB", atau "Photo cannot exceed 10 MB".

**Yang harus dilakukan**

Periksa file terhadap batasannya:

- **Logo** di General settings: PNG atau SVG, maksimal 5MB.
- **Foto item atau produk**: PNG, JPEG, atau WebP, maksimal 5MB.
- **Foto crew**: PNG, JPG, atau WebP, maksimal 10MB.
- **Foto pelamar** di formulir lamaran kerja: gambar, maksimal 2MB.
- **Résumé pelamar** di formulir lamaran kerja: hanya PDF, maksimal 2MB.

Konversi atau perkecil filenya, lalu unggah lagi.

## Nama atau email sudah dipakai

**Yang Anda lihat**

Pesan seperti "Station already exists", "Unit already exists", "Supplier already exists", "Payment method already exists", "Another item already has this SKU.", "Another role already has this name", atau "That login email is already in use."

**Yang harus dilakukan**

1. Cari data yang sudah ada di daftar. Ejaannya mungkin sedikit berbeda atau berada di halaman lain pada daftar.
2. Gunakan data yang sudah ada, atau pilih nama lain.
3. Untuk email: setiap email hanya bisa dimiliki satu login. Jika email itu milik pengguna yang aksesnya dicabut, tambahkan lagi pengguna itu dari **Users** dengan **New user** untuk mengembalikan loginnya.
