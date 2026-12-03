---
title: Laporan Store
description: Baca Sales report dan Service charge report, pilih rentang tanggal, dan pahami arti setiap angkanya.
---
# Laporan Store

## Apa itu laporan Store

Laporan Store merangkum entri penjualan yang Anda catat selama periode yang Anda pilih. Ada dua laporan: **Sales report**, yang menampilkan total penjualan, cara uang diterima, produk terlaris, dan bahan yang terpakai, serta **Service charge report**, yang menampilkan service charge yang terkumpul hari demi hari. Laporan hanya membaca data Anda. Apa pun yang Anda lakukan di laporan tidak mengubah penjualan atau stok.

Laporan ada di aplikasi **Store**. Rail di sisi paling kiri berfungsi untuk berpindah antara **Store** dan **HR**.

### Yang dapat Anda lakukan

- Melihat penjualan bersih, penjualan kotor, diskon, service charge, dan pajak untuk rentang tanggal mana pun
- Memeriksa apakah pembayaran yang diterima cocok dengan penjualan bersih
- Melihat produk mana yang paling laku
- Melihat berapa banyak tiap bahan yang terpakai oleh penjualan, berdasarkan resep
- Melihat service charge yang terkumpul per hari

## Membuka laporan

1. Di menu kiri, pilih **Reports**.
2. Pilih **Sales** atau **Service charge**.

Kedua laporan disusun dari entri penjualan, jadi kelengkapannya bergantung pada apa yang Anda catat. Lihat [Penjualan](/help-center/sales).

## Memilih rentang tanggal

Setiap laporan terbuka dengan rentang 30 hari terakhir, berakhir hari ini.

1. Di bagian atas laporan, pilih tanggal **From** dan tentukan hari pertama.
2. Pilih tanggal **To** dan tentukan hari terakhir.

Laporan dihitung ulang begitu Anda mengubah tanggal. Kedua hari tersebut ikut dihitung. Sebuah entri dihitung pada **Date** yang Anda isi di entri penjualan, bukan pada hari entri itu diketik. **From** tidak dapat lebih lambat dari **To**.

![Tanggal From dan To di bagian atas Sales report](/help-media/store-reports-01-date-range.png)

> **Tips:** Untuk satu hari saja, atur **From** dan **To** ke tanggal yang sama.

## Membaca Sales report

### Angka utama

- **Net sales**: total yang dibayar pelanggan, setelah diskon dan termasuk service charge serta pajak.
- **Gross sales**: jumlah dikali harga jual, sebelum diskon, service charge, dan pajak.
- **Discount**: total semua diskon.
- **Service charge**: total service charge.
- **Tax (PB1)**: total pajak.
- **Entries**: jumlah entri penjualan dalam rentang tersebut, dan tersebar di berapa hari.

![Sales report dengan angka utama dan grafik Net sales by day](/help-media/store-reports-02-sales-report.png)

Peran Super admin juga melihat tiga angka biaya: **Est. COGS** (perkiraan biaya bahan yang terpakai), **Est. gross profit** (net sales dikurangi biaya tersebut), dan **Est. margin**. Jika ada bahan yang belum memiliki harga, **Est. COGS** diberi tanda bintang dan keterangan bahwa sebagian bahan belum memiliki harga. Harga terutama berasal dari pembelian Anda. Lihat [Pembelian](/help-center/purchases).

### Net sales by day

Jika rentang tersebut memiliki penjualan di lebih dari satu hari, grafik garis menampilkan penjualan bersih tiap hari.

### Payment reconciliation

Tabel ini menjumlahkan pembayaran pada entri penjualan Anda per **Payment method**, misalnya Cash dan QRIS, dengan **Total collected** di bagian bawah.

Jika total yang diterima berbeda dari net sales, sebuah peringatan menampilkan selisihnya sebagai unreconciled. Penyebab yang umum adalah entri penjualan yang disimpan tanpa pembagian pembayaran. Buka entri tersebut dan tambahkan metode pembayarannya.

### Ingredient usage (from recipes)

Pilih **Ingredient usage (from recipes)** untuk membuka bagian ini. Di sini tercantum setiap bahan dan prep item yang terpakai oleh penjualan dalam rentang tersebut, beserta **Qty used**. Jumlahnya dihitung dari resep tiap produk dan jumlah yang terjual, sama seperti cara stok dipotong saat Anda menyimpan entri penjualan. Produk tanpa resep tidak menambah apa pun di sini. Peran Super admin juga melihat **Est. cost** per baris.

### Top products

Tabel ini mencantumkan setiap produk yang terjual dalam rentang tersebut beserta **Qty sold** dan **Revenue**, dengan revenue tertinggi di urutan pertama. Revenue di sini adalah jumlah terjual dikali harga jual produk saat ini, sehingga tidak mencakup diskon, service charge, atau pajak.

![Tabel Payment reconciliation dan Top products pada Sales report](/help-media/store-reports-03-payment-and-products.png)

## Membaca Service charge report

Gunakan laporan ini saat Anda memerlukan angka service charge saja.

- **Total service charge**: service charge dari semua entri penjualan dalam rentang tersebut.
- **Days with sales**: jumlah hari yang memiliki setidaknya satu entri penjualan.
- **Entries**: jumlah entri penjualan dalam rentang tersebut.

Jika rentang tersebut memiliki lebih dari satu hari dengan penjualan, grafik **Service charge by day** menampilkan nominal per hari. Di bawahnya, tabel **By day** mencantumkan tiap **Date** beserta jumlah **Entries** dan **Service charge**, dengan hari terbaru di urutan pertama.

![Service charge report dengan total dan tabel By day](/help-media/store-reports-04-service-charge.png)

Service charge adalah 5% dari gross sales, dihitung saat tiap entri penjualan disimpan.

## Jika laporan kosong

Jika rentang tersebut tidak memiliki entri penjualan, angka-angkanya menampilkan nol dan tabel menampilkan pesan singkat seperti "No sales in this range". Perlebar rentang tanggal, atau periksa apakah penjualan untuk hari-hari tersebut sudah dicatat di **Sales**.

## Siapa yang dapat melakukan ini

Kedua laporan memerlukan izin **View** di baris **Sales**. Akses diatur per peran di **HR**, pada **Settings**, lalu **Roles & permissions**. Tanpa izin tersebut, laporan tidak muncul di menu.

Angka biaya (**Est. COGS**, **Est. gross profit**, **Est. margin**, dan **Est. cost**) hanya ditampilkan untuk peran Super admin.

Lihat [Pengguna dan peran](/help-center/users-and-roles) untuk mengubah apa yang dapat dilakukan sebuah peran.
