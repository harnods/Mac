---
title: Produk
description: Tambahkan menu yang Anda jual, atur harga, buat paket dan add-on, impor daftar, arsipkan produk lama, dan simpan buku menu sebagai PDF.
---
# Produk

## Apa itu produk

Produk adalah item yang dijual kafe Anda, misalnya Kopi Susu Aren atau Croissant Butter. Setiap produk punya nama, harga jual, kategori, dan station. Halaman **Products** ada di aplikasi **Store**. Rail di sisi paling kiri berpindah antara **Store** dan **HR**.

Produk punya salah satu dari dua tipe. **Ala carte** adalah satu item. **Set** adalah paket berisi beberapa produk lain yang dijual bersama. Produk apa pun juga bisa ditandai sebagai **Add-on**, yaitu tambahan untuk produk lain dengan harga tambahan.

### Yang bisa Anda lakukan

- Menambah produk satu per satu, atau mengimpor banyak produk dari spreadsheet.
- Mengatur harga, kategori, station, foto, dan SKU.
- Membuat set dan add-on.
- Menyimpan produk sebagai draft sampai siap, dan mengarsipkannya saat tidak dijual lagi.
- Menyimpan buku menu sebagai PDF.

## Mencari produk

1. Di menu kiri, pilih **Products**.
2. Gunakan filter **Category** atau **Status**, atau ketik di **Search products**.
3. Pilih **Column settings** untuk memilih kolom yang tampil: **SKU**, **Category**, **Station**, **On menu**, **Selling price**, **Add-on**, **Recipe**, dan **Last updated**.
4. Pilih salah satu baris untuk membuka produk.

![Daftar Products dengan filter Category dan Status, kolom pencarian, dan tabel produk](/help-media/products-01-list.png)

Filter **Status** berisi **Active**, **Draft**, dan **Archived**. Produk yang diarsipkan tetap tersembunyi sampai Anda memilih **Archived**. Prep item yang Anda jual di menu pesanan juga muncul di daftar ini.

## Menambah produk

1. Di menu kiri, pilih **Products**.
2. Pilih **New product**.
3. Pada **Type**, pilih **Ala carte** atau **Set**.
4. Isi **Name**. Kolom ini wajib diisi.
5. Isi **SKU** jika Anda memakai kode produk. Setiap SKU harus unik.
6. Pilih **Unit**. Untuk set, unitnya selalu "set".
7. Isi **Description**.
8. Pilih **Category** dan **Station**. Docket pesanan dicetak di printer station ini. Untuk menambah kategori atau station baru, ketik namanya di kolom tersebut lalu pilih pilihan yang menawarkan untuk menambahkannya sebagai data baru.
9. Aktifkan **Show on the order menu** jika pelanggan bisa memesan produk ini.
10. Isi **Selling price**, misalnya Rp25.000.
11. Pada **Photo**, pilih **Choose file** lalu pilih gambar persegi, maksimal 5MB.
12. Pilih **Save**. Untuk melanjutkan nanti, pilih **Save as draft**.

![Form New product dengan Type, Name, SKU, Unit, Category, Station, Selling price, dan kolom Photo](/help-media/products-02-new-product.png)

> **Tips:** Produk draft belum ada di menu pesanan. Buka produknya lalu pilih **Actions**, kemudian **Publish** saat sudah siap.

## Membuat set

1. Mulai produk baru dan pilih **Set** pada **Type**.
2. Pada **Included products**, ketik di **Add product** lalu pilih produk. Ulangi untuk setiap produk dalam set.
3. Ubah **Qty** tiap produk jika set berisi lebih dari satu.
4. Isi kolom lainnya lalu pilih **Save**.

Set harus berisi minimal satu produk.

## Membuat add-on

1. Mulai produk baru, misalnya Extra espresso shot.
2. Aktifkan **Add-on**.
3. Pada **Add-on price**, pilih **Same price for all products** atau **Price per product**.
4. Isi **Price**, lalu pilih **Product** yang bisa diberi add-on ini.
5. Pilih **Add product** untuk menambah produk lain.
6. Pilih **Save**.

![Toggle Add-on dalam keadaan aktif, menampilkan pilihan Add-on price, kolom Price, dan kolom Product](/help-media/products-03-add-on.png)

## Mengedit produk

1. Buka produknya.
2. Pilih **Actions**, lalu **Edit**.
3. Ubah kolom yang diperlukan lalu pilih **Save changes**.

Dari menu **Actions** yang sama, Anda bisa memilih **Set as draft** untuk menarik produk aktif dari menu pesanan, atau **Publish** untuk mengaktifkan draft.

Halaman produk juga punya empat tab: **Sales**, **Recipe**, **Included products** (khusus set), dan **Changelog**. Di tab **Recipe**, pilih **Create recipe** jika produk belum punya resep. Lihat [Resep](/help-center/recipes).

### Mengubah beberapa produk sekaligus

1. Di daftar, centang kotak pada setiap produk.
2. Pilih **Bulk actions**, lalu **Edit**.
3. Pilih **Category** atau **Station** baru, lalu pilih **Save changes**.

## Mengarsipkan atau menghapus produk

1. Buka produknya dan pilih **Actions**.
2. Pilih **Delete**, lalu **Delete item** untuk konfirmasi.

Produk yang sudah punya penjualan tidak bisa dihapus, supaya riwayat penjualannya tetap utuh. Untuk produk seperti itu, menu menampilkan **Archive**. Produk yang diarsipkan hilang dari menu pesanan dan daftar produk. Untuk mengembalikannya, filter daftar dengan **Archived**, buka produknya, lalu pilih **Actions**, kemudian **Unarchive**. Produk kembali sebagai draft.

> **Penting:** Item yang dihapus tidak bisa dikembalikan.

## Mengimpor produk

1. Di halaman **Products**, pilih **Import**.
2. Pilih **Upload file** lalu tambahkan file XLSX, XLS, atau CSV, atau pilih **Paste from spreadsheet**, tempel sel beserta baris judulnya, lalu pilih **Continue**.
3. Cocokkan kolom Anda dengan **Name**, **Category**, dan **Unit**. **Name** dan **Unit** wajib diisi. Lalu pilih tombol pratinjau, misalnya **Preview 3 rows**.
4. Untuk baris yang namanya sudah ada, pilih **Skip**, **Overwrite**, atau **Add new**.
5. Pilih tombol impor, misalnya **Import 3 items**, lalu **Done**.

![Dialog Import products di langkah Map, dengan kolom Name, Category, dan Unit](/help-media/products-04-import.png)

Kategori dan unit yang belum ada akan dibuat otomatis. Satu kali impor memuat maksimal 500 baris. Tambahkan harga, station, dan foto setelahnya dengan mengedit tiap produk.

## Menyimpan buku menu sebagai PDF

1. Di halaman **Products**, pilih **Menu book**. Buku menu terbuka di tab baru.
2. Pilih **Save as PDF**, lalu **Small, to send** atau **Full size**.
3. Di dialog cetak browser Anda, pilih simpan sebagai PDF.

![Buku menu dengan halaman sampul dan menu Save as PDF yang terbuka](/help-media/products-05-menu-book.png)

Buku menu memuat produk aktif yang **Show on the order menu**-nya aktif. Add-on tidak dimasukkan. Produk dikelompokkan dalam Food, Drinks, dan Dessert, dengan set di urutan pertama.

## Siapa yang bisa melakukan ini

Akses mengikuti izin **Products** pada role Anda. **View** menampilkan daftar, halaman produk, dan buku menu. **Add** menampilkan **New product** dan **Import**. **Edit** mengizinkan pengeditan, publish, arsip, dan edit massal. **Delete** mengizinkan penghapusan. Lihat [Pengguna dan role](/help-center/users-and-roles).
