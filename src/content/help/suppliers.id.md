---
title: Supplier
description: Kelola daftar supplier dan kontaknya, hubungkan bahan yang disediakan tiap supplier, dan tentukan supplier utama per bahan.
---
# Supplier

## Apa itu supplier

Supplier adalah usaha tempat Anda membeli bahan, misalnya CV Sumber Kopi. Untuk tiap supplier Anda dapat menyimpan orang yang Anda hubungi di sana (PIC) beserta nomor WhatsApp mereka, dan daftar bahan yang disediakannya. Supplier kemudian dipilih pada permintaan pembelian dan pembelian, sehingga Anda selalu tahu dari mana sebuah item berasal.

Supplier ada di aplikasi **Store**. Rail di sisi paling kiri berfungsi untuk berpindah antara **Store** dan **HR**.

### Yang dapat Anda lakukan

- Menambah, mengedit, dan menghapus supplier
- Menyimpan satu atau beberapa PIC dengan nomor WhatsApp untuk tiap supplier
- Menghubungkan bahan yang disediakan supplier
- Menentukan supplier utama untuk sebuah bahan
- Menambah supplier baru secara langsung saat mengisi pembelian

## Menambah supplier

1. Di menu kiri, pilih **Purchasing**, lalu **Suppliers**.
2. Pilih **New supplier**.

![Daftar Suppliers dengan tombol New supplier](/help-media/suppliers-01-list.png)

3. Isi **Supplier name**. Kolom ini wajib diisi, dan dua supplier tidak boleh memiliki nama yang sama.
4. Di bagian **PIC**, isi nama kontak pada kolom pertama dan nomor WhatsApp pada kolom kedua, misalnya Pak Hendra dan 0812 3456 7890.
5. Untuk menambah kontak lain, pilih **Add PIC**. Untuk menghapus kontak, pilih ikon tempat sampah (**Remove PIC**) di sebelahnya.
6. Pilih **Save**.

![Jendela New supplier dengan nama supplier dan satu PIC terisi](/help-media/suppliers-02-new-supplier.png)

Supplier kini muncul di daftar beserta **PIC & WhatsApp** dan jumlah **Ingredients** yang terhubung. Nomor WhatsApp ditampilkan sebagai tautan: pilih nomor tersebut untuk membuka obrolan WhatsApp dengan kontak itu.

> **Tips:** Anda tidak harus ke halaman ini terlebih dahulu. Di kolom **Supplier** mana pun, misalnya pada pembelian baru, ketik nama yang belum ada lalu pilih opsi untuk menambahkannya sebagai supplier baru. Hanya namanya yang tersimpan, jadi tambahkan PIC di sini nanti.

## Mengedit supplier atau PIC

1. Di daftar **Suppliers**, pilih menu **Actions** di akhir baris, lalu **Edit**. Anda juga dapat membuka supplier dan memilih **Actions**, lalu **Edit**.
2. Ubah **Supplier name**, atau tambah, ubah, dan hapus PIC.
3. Pilih **Save changes**.

## Menghubungkan bahan yang disediakan supplier

1. Di daftar **Suppliers**, pilih sebuah supplier untuk membukanya.
2. Di bagian **Ingredients**, pilih **Add ingredients**.
3. Cari jika perlu, lalu centang setiap bahan yang disediakan supplier ini, misalnya Espresso beans dan Palm sugar syrup.
4. Pilih tombol tambah di bagian bawah. Tombol ini menampilkan jumlah yang Anda centang, misalnya **Add 2 ingredients**.

![Halaman supplier dengan Supplier info dan tabel Ingredients](/help-media/suppliers-03-detail.png)

Tiap bahan yang terhubung menampilkan **Category**, **Primary supplier**, dan kapan hubungan tersebut terakhir diperbarui. Pilih sebuah bahan untuk membukanya. Hanya bahan (ingredient) yang dapat dihubungkan ke supplier.

Untuk melepas hubungan sebuah bahan, pilih menu **Actions** di akhir barisnya, pilih **Remove**, lalu konfirmasi dengan **Remove ingredient**. Tindakan ini hanya menghapus hubungannya. Bahan itu sendiri dan stoknya tetap seperti semula.

## Menentukan supplier utama sebuah bahan

Sebuah bahan dapat memiliki beberapa supplier, dan salah satunya adalah supplier utama.

- Supplier pertama yang dihubungkan ke sebuah bahan otomatis menjadi supplier utamanya.
- Untuk mengubahnya, buka supplier yang seharusnya menjadi utama, pilih menu **Actions** pada baris bahan tersebut, lalu **Set as primary**.

Di kolom **Primary supplier**, badge **Primary** berarti supplier inilah yang utama. Jika bukan, kolom tersebut menampilkan nama supplier yang menjadi utama.

Jika Anda melepas hubungan dengan supplier utama, supplier berikutnya milik bahan tersebut, jika ada, menjadi utama.

## Mencari supplier

Gunakan kolom pencarian di atas daftar untuk mencari supplier berdasarkan nama. Di dalam halaman supplier, kolom pencarian pada bagian **Ingredients** mencari bahan berdasarkan nama atau kategorinya.

## Menghapus supplier

1. Di daftar **Suppliers**, pilih menu **Actions** di akhir baris, lalu **Delete**. Anda juga dapat membuka supplier dan memilih **Actions**, lalu **Delete**.
2. Konfirmasi dengan **Delete supplier**.

> **Penting:** Supplier yang sudah dihapus tidak dapat dipulihkan. PIC dan hubungan bahannya ikut terhapus. Supplier yang sudah dipakai pada permintaan pembelian atau pembelian tidak dapat dihapus.

## Siapa yang dapat melakukan ini

Akses diatur per peran di **HR**, pada **Settings**, lalu **Roles & permissions**.

- **Purchasing**, **View**: diperlukan untuk membuka halaman **Suppliers**.
- **Purchasing**, **Create requests** atau **Record purchases**: menambah, mengedit, dan menghapus supplier, serta mengelola bahannya.
- **Ingredients**, **Edit**: juga mengizinkan menambah dan melepas bahan milik supplier serta menentukan supplier utama.

Lihat [Pengguna dan peran](/help-center/users-and-roles) untuk mengubah apa yang dapat dilakukan sebuah peran. Untuk cara supplier digunakan, lihat [Permintaan pembelian](/help-center/purchase-requests) dan [Pembelian](/help-center/purchases).
