---
title: Penjualan
description: Catat produk yang terjual, bagi pembayaran ke beberapa metode, dan pahami bagaimana penjualan mengurangi stok lewat resep.
---
# Penjualan

## Apa itu entri penjualan

Entri penjualan (sales entry) adalah catatan produk yang Anda jual, misalnya semua yang terjual di Central Perk dalam satu hari atau satu shift. Anda mengisi produk dan jumlahnya, lalu Superp menghitung penjualan kotor, service charge, pajak, dan penjualan bersih untuk Anda. Menyimpan entri juga mengurangi stok: bahan dalam resep tiap produk dipotong secara otomatis.

Sales ada di aplikasi **Store**. Rail di sisi paling kiri berfungsi untuk berpindah antara **Store** dan **HR**.

### Yang dapat Anda lakukan

- Mencatat produk dan jumlah yang terjual pada suatu tanggal
- Menambahkan diskon dan melihat penjualan bersih berubah saat Anda mengetik
- Membagi pembayaran ke beberapa metode pembayaran
- Memperbaiki tanggal, shift, catatan, diskon, dan pembayaran sebuah entri
- Menghapus entri dan mengembalikan stoknya

## Mencatat entri penjualan

1. Di menu kiri, pilih **Sales**.
2. Pilih **New sales entry**.

![Daftar Sales dengan tombol New sales entry](/help-media/sales-01-list.png)

3. Di bagian **Details**, periksa **Date**. Awalnya berisi tanggal hari ini. Isi **Shift**, misalnya "Pagi", dan **Notes** jika Anda ingin memberi keterangan pada entri.
4. Di bagian **Products sold**, buka kolom **Product**. Ketik untuk mencari dan centang setiap produk yang terjual. Setiap produk yang dicentang mendapat barisnya sendiri. Produk yang diarsipkan tidak ditampilkan.
5. Untuk tiap baris, isi **Qty sold** dan periksa **Unit**.
6. Untuk menambah baris kosong, pilih **Add product**. Untuk menghapus baris, pilih ikon tempat sampah (**Remove product**) di akhir baris.
7. Di bagian **Sales summary**, isi **Total discount** jika Anda memberikan diskon.
8. Di bagian **Payment**, catat bagaimana uang diterima. Lihat bagian berikutnya.
9. Pilih **Save**. Entri terbuka dan stok diperbarui.

![Formulir New sales entry dengan dua produk, Sales summary, dan bagian Payment](/help-media/sales-02-form.png)

Satu produk hanya dapat muncul sekali dalam satu entri. Jumlahkan kuantitasnya, jangan ditambahkan dua kali.

### Cara total dihitung

- **Gross sales**: jumlah dikali harga jual yang diatur pada tiap produk.
- **Total discount**: nilai yang Anda ketik. Tidak dapat melebihi gross sales.
- **Service charge (5%)**: 5% dari gross sales, sebelum diskon.
- **Tax (PB1 10%)**: 10% dari gross sales dikurangi diskon ditambah service charge.
- **Net sales**: gross sales dikurangi diskon, ditambah service charge dan pajak.

Contoh: 10 Kopi Susu Aren seharga Rp28.000 menghasilkan gross sales Rp280.000. Tanpa diskon, service charge adalah Rp14.000, pajak Rp29.400, dan net sales Rp323.400.

Nilai-nilai ini tersimpan bersama entri, sehingga total sebuah entri tetap sama walaupun Anda mengubah harga produk di kemudian hari.

## Membagi pembayaran ke beberapa metode

1. Di bagian **Payment**, pilih metode pembayaran pada baris pertama, misalnya Cash, lalu isi nominalnya.
2. Pilih **Add payment method** untuk menambah baris lain, misalnya QRIS, beserta nominalnya.
3. Pastikan jumlah seluruh nominal sama dengan **Net sales**. Pada contoh di atas, bisa berupa Cash Rp100.000 dan QRIS Rp223.400.

![Bagian Payment dengan dua metode pembayaran yang jumlahnya sama dengan net sales](/help-media/sales-03-payment-split.png)

Jika jumlahnya tidak cocok, formulir menampilkan "Payment total must equal net sales" saat Anda menyimpan. Anda juga dapat membiarkan baris pembayaran kosong dan menyimpan entri tanpa pembagian pembayaran.

> **Tips:** Jika metode pembayaran belum ada di daftar, ketik namanya di kolom tersebut lalu pilih opsi untuk menambahkannya sebagai metode pembayaran baru. Metode itu tersimpan untuk pemakaian berikutnya. Daftar lengkapnya ada di **Settings**, lalu **Payment methods**.

## Bagaimana penjualan mengurangi stok

Saat Anda menyimpan entri, Superp melihat resep setiap produk yang terjual dan memotong bahan yang terpakai.

- Untuk produk biasa, bahan dan prep item dalam resepnya dipotong, sebanding dengan jumlah yang terjual. Menjual 10 Kopi Susu Aren memotong sepuluh kali Espresso beans, Fresh milk, dan Palm sugar syrup untuk satu porsi.
- Jika produk yang Anda jual adalah prep item yang dibuat lebih dulu, stok jadinya sendiri yang dipotong.
- Produk tanpa resep tidak mengubah stok apa pun.

Agar hasilnya akurat, jaga resep Anda tetap terbaru. Lihat [Resep](/help-center/recipes) dan [Item inventaris](/help-center/inventory-items).

## Melihat entri penjualan

Di daftar **Sales**, pilih sebuah baris, atau pilih menu **Actions** di akhir baris lalu **View details**.

Entri menampilkan **Date**, **Shift**, siapa yang membuatnya, dan **Net sales**, diikuti **Products sold**, **Payment methods**, **Notes**, dan **Sales summary**.

Di daftar, gunakan kolom pencarian untuk mencari entri berdasarkan catatannya, dan pilih **Column settings** untuk menampilkan atau menyembunyikan kolom **Date**, **Products sold**, **Qty sold**, **Net sales**, dan **Recorded by**.

## Mengedit entri penjualan

1. Buka entri penjualan.
2. Pilih **Actions**, lalu **Edit**.
3. Ubah **Date**, **Shift**, **Notes**, **Total discount**, atau metode pembayarannya. Total dihitung ulang.
4. Pilih **Save changes**.

> **Penting:** Produk yang terjual tidak dapat diubah pada entri yang sudah ada. Untuk memperbaiki produk atau jumlah, hapus entri tersebut dan catat yang baru.

## Menghapus entri penjualan

1. Di daftar **Sales**, pilih menu **Actions** di akhir baris, lalu **Delete**. Anda juga dapat membuka entri dan memilih **Actions**, lalu **Delete**.
2. Konfirmasi dengan **Delete sales entry**.

Entri penjualan yang sudah dihapus tidak dapat dipulihkan. Stok yang terpakai oleh entri tersebut dikembalikan.

## Penomoran

Setiap entri penjualan mendapat nomor urut sendiri saat disimpan, ditampilkan dengan tanda pagar di kolom **Number** dan di judul halaman, misalnya Sales entry #10090.

## Siapa yang dapat melakukan ini

Akses diatur per peran di **HR**, pada **Settings**, lalu **Roles & permissions**, di baris **Sales**.

- **View**: melihat daftar dan membuka entri.
- **Add**: mencatat entri penjualan baru. Peran dengan **Add** tetapi tanpa **View** dapat mencatat entri tetapi tidak dapat melihat daftarnya.
- **Edit**: mengubah detail, diskon, dan pembayaran sebuah entri.
- **Delete**: menghapus entri.

Lihat [Pengguna dan peran](/help-center/users-and-roles) untuk mengubah apa yang dapat dilakukan sebuah peran. Untuk menganalisis penjualan yang Anda catat, lihat [Laporan Store](/help-center/store-reports).
