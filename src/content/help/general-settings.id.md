---
title: Pengaturan umum dan metode pembayaran
description: Atur nama usaha, alamat, kontak, dan logo, serta kelola metode pembayaran yang dipilih tim Anda saat mencatat penjualan.
---
# Pengaturan umum dan metode pembayaran

## Apa itu pengaturan umum

Pengaturan umum menyimpan profil usaha Anda: nama, alamat, nomor telepon, email, website, dan logo. Nama usaha dan logo tampil di header aplikasi dan di halaman login, sehingga tim Anda melihat identitas kafe Anda. Metode pembayaran adalah daftar cara pelanggan membayar, misalnya Cash atau QRIS, yang dipilih tim Anda saat mencatat penjualan.

Kedua halaman ini ada di aplikasi **Store**, di bawah **Settings** pada menu kiri. Rail di sisi paling kiri berpindah antara **Store** dan **HR**.

### Yang bisa Anda lakukan

- Mengatur atau mengubah nama usaha dan detail kontak.
- Mengunggah logo.
- Menambah, mengganti nama, dan menghapus metode pembayaran.

## Memperbarui profil usaha

1. Di menu kiri, pilih **Settings**, lalu **General**.
2. Pada **Business profile**, isi **Business name**, misalnya Central Perk. Kolom ini wajib diisi dan memuat maksimal 60 karakter.
3. Isi **Address**. Kolom ini memuat maksimal 250 karakter.
4. Isi **Phone number**. Gunakan hanya angka, spasi, dan karakter + ( ) -.
5. Isi **Email**, misalnya halo@centralperk.example.
6. Isi **Website**, misalnya centralperk.example.
7. Pilih **Save changes**.

![Halaman General dengan bagian Business profile: Business name, Address, Phone number, Email, Website, dan Logo](/help-media/general-settings-01-business-profile.png)

Jika ada kolom yang tidak valid, pesan muncul di bawah kolom tersebut dan tidak ada yang disimpan. Perbaiki kolomnya lalu pilih **Save changes** lagi.

> **Tips:** Pilih **Cancel** untuk membatalkan ketikan Anda dan kembali ke nilai yang terakhir disimpan.

## Mengunggah logo

1. Di menu kiri, pilih **Settings**, lalu **General**.
2. Pada **Logo**, pilih **Choose file** lalu pilih file PNG atau SVG, maksimal 5MB.
3. Tunggu sampai pratinjau muncul di bawah kolom.
4. Pilih **Save changes**.

![Kolom Logo di halaman General dengan logo yang sudah diunggah beserta pratinjaunya](/help-media/general-settings-02-logo.png)

Logo belum diterapkan sampai Anda memilih **Save changes**. Untuk menghapus logo, kosongkan file dari kolom **Logo** lalu simpan lagi.

## Menambah metode pembayaran

1. Di menu kiri, pilih **Settings**, lalu **Payment methods**.
2. Pilih **New payment method**.
3. Isi **Name**, misalnya EDC Bank Mandiri, QRIS, atau Cash. Kolom ini wajib diisi dan memuat maksimal 60 karakter.
4. Pilih **Save**.

![Halaman Payment methods dengan daftar metode dan dialog New payment method yang terbuka](/help-media/general-settings-03-new-payment-method.png)

Setiap nama hanya bisa dipakai sekali. Jika nama sudah ada di daftar, aplikasi memberi tahu bahwa metode pembayaran tersebut sudah ada. Ketik di **Search payment methods** untuk mencari metode di daftar yang panjang.

Metode di daftar ini adalah pilihan yang dilihat tim Anda di kolom pembayaran saat mencatat penjualan. Lihat [Penjualan](/help-center/sales).

## Mengganti nama metode pembayaran

1. Di menu kiri, pilih **Settings**, lalu **Payment methods**.
2. Pada barisnya, buka menu **Actions** (tiga titik) lalu pilih **Edit**.
3. Ubah **Name** lalu pilih **Save changes**.

## Menghapus metode pembayaran

1. Di menu kiri, pilih **Settings**, lalu **Payment methods**.
2. Pada barisnya, buka menu **Actions** (tiga titik) lalu pilih **Delete**.
3. Pilih **Delete** untuk konfirmasi.

> **Penting:** Metode pembayaran yang dihapus tidak bisa dikembalikan. Catatan penjualan yang sudah tersimpan tetap memakai nama metode yang dihapus sebagai nama pembayaran yang tercatat.

## Siapa yang bisa melakukan ini

- **General**: hanya role Super admin yang bisa membuka halaman ini dan menyimpan perubahan.
- **Payment methods**: akses mengikuti izin **Sales** pada role Anda. **View** menampilkan daftar, **Add** menampilkan **New payment method**, **Edit** mengizinkan penggantian nama, dan **Delete** mengizinkan penghapusan. Di pengaturan role, **Sales** tercantum di bawah **Orders**.

Role diatur di aplikasi **HR**. Lihat [Pengguna dan role](/help-center/users-and-roles).
