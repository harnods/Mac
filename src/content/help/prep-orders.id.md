---
title: Prep order
description: Rencanakan dan catat produksi internal. Ubah ingredient menjadi prep item dan jaga stok tetap benar di kedua sisi.
---
# Prep order

## Apa itu prep order

Prep order adalah catatan saat kru Anda membuat prep item dari ingredient, mengikuti sebuah resep. Misalnya, Bar membuat Cold brew concentrate dari Espresso beans. Saat order diselesaikan, Superp mengeluarkan ingredient dari stok dan menambahkan prep item yang sudah jadi ke stok, sehingga keduanya tetap benar tanpa penyesuaian manual.

Prep order ada di aplikasi **Store** (rail di sisi paling kiri berpindah antara **Store** dan **HR**), di bawah **Prep orders** pada menu kiri.

### Yang dapat Anda lakukan

- Merencanakan prep untuk suatu tanggal dan melihat apakah ingredient Anda cukup.
- Menghitung berapa prep yang dapat dibuat dari ingredient yang Anda miliki.
- Mencatat hasil aktual dan menjelaskan perbedaannya dari target.
- Membatalkan prep yang tidak jadi dibuat.

### Sebelum memulai

Prep order memerlukan resep yang hasilnya adalah prep item, dengan minimal satu ingredient. Buat prep item di [Item inventaris](/help-center/inventory-items) dan resepnya di [Resep](/help-center/recipes) terlebih dahulu. Jika peran Anda dibatasi pada station tertentu, Anda hanya melihat resep dan prep order dari station tersebut.

## Membuat prep order

1. Di menu kiri, pilih **Prep orders**.
2. Pilih **New prep order**.
3. Atur **Date**. Kolom ini wajib diisi.
4. Pilih **Recipe**. Kolom ini wajib diisi. Tabel **Ingredients** muncul begitu Anda memilihnya.
5. Pada **Prep by**, biarkan **Set prep count** dan isi **Preps**: berapa kali Anda membuat resep tersebut. Teks di bawah kolom menampilkan targetnya, misalnya Target 2.000 ml.
6. Tambahkan **Notes** jika kru memerlukan instruksi.
7. Pilih **Save**.

![Formulir New prep order dengan resep terpilih, jumlah prep, dan tabel Ingredients beserta status stok](/help-media/prep-orders-01-new-prep-order.png)

Order disimpan dengan status **Pending** dan terbuka di halaman detailnya.

## Memeriksa ketersediaan ingredient

Tabel **Ingredients** pada formulir menampilkan, untuk setiap ingredient:

- **Per prep**: jumlah yang dibutuhkan satu prep.
- **Needed**: jumlah untuk banyaknya prep yang Anda isi.
- **Available**: stok yang Anda miliki sekarang.
- **Stock**: **Sufficient** atau **Insufficient**.

Di bawah tabel, Superp memberi tahu apakah semua ingredient tersedia atau berapa yang tidak cukup. Gunakan menu pada baris untuk melihat angka dalam satuan lain.

> **Tips:** Anda tetap dapat menyimpan prep order dengan ingredient yang tidak cukup. Superp memberi peringatan setelah menyimpan, sehingga Anda dapat membeli atau menyesuaikan stok sebelum prep dibuat.

## Merencanakan dari ingredient yang Anda miliki

Gunakan cara ini jika pertanyaannya adalah "berapa banyak yang bisa saya buat dengan yang ada?"

1. Pada formulir **New prep order**, pilih **Recipe**.
2. Pada **Prep by**, pilih **From ingredient**.
3. Pilih **Ingredient** dan isi **Qty** yang ingin dipakai beserta satuannya. Misalnya 1 kg Espresso beans.
4. Baca kotak hasilnya. Kotak ini menunjukkan berapa banyak yang dihasilkan jumlah tersebut, berapa ingredient lain yang dibutuhkan, dan apakah ada ingredient lain yang membatasi hasilnya.
5. Pilih **Save**. Jumlah prep mengikuti hasil perhitungan.

![Mode From ingredient yang menunjukkan hasil dari satu jumlah ingredient dan kebutuhan lainnya](/help-media/prep-orders-02-from-ingredient.png)

## Menyelesaikan prep order

Selesaikan order saat prep benar-benar sudah dibuat.

1. Di daftar **Prep orders**, pilih nomor order.
2. Pilih **Complete**.
3. Pada dialog **Complete prep order**, isi **Actual yield**. Kolom ini wajib diisi. Dialog menampilkan target di atas kolom.
4. Periksa pesan di bawah kolom:
   - **On target**: hasil sesuai target.
   - **Waste**: hasil di bawah target.
   - **Non-standard**: hasil di atas target.
5. Jika hasil berbeda dari target, isi **Reason**. Dalam kondisi ini kolom tersebut wajib diisi.
6. Pilih **Complete**.

![Dialog Complete prep order dengan actual yield, pesan waste, dan kolom reason](/help-media/prep-orders-03-complete-dialog.png)

Status berubah menjadi **Completed**. Halaman detail kini menampilkan **Actual yield**, **Variance**, dan **Reason**, dan kolom ingredient berjudul **Used**, bukan lagi **Planned**.

## Bagaimana prep order mengubah stok

- **Membuat** order tidak mengubah apa pun. Order adalah rencana.
- **Menyelesaikan** order mengurangi on hand setiap ingredient sebesar jumlah yang direncanakan, dan menambahkan hasil aktual ke on hand prep item.
- **Membatalkan** order tidak mengubah apa pun.

Setiap pergerakan muncul di tab **Stock movements** milik item: **Prep consumption** pada ingredient dan **Prep output** pada prep item, keduanya tertaut ke prep order. Halaman prep item juga mencantumkan order-ordernya di tab **Prep orders**.

> **Penting:** Ingredient dikurangi sesuai rencana, meskipun hasil aktual lebih rendah atau lebih tinggi. Catat perbedaan sebenarnya di **Reason** agar waste dapat ditindaklanjuti.

Jika resep menghasilkan dalam satuan yang tidak dapat dikonversi ke satuan stok prep item, misalnya gram ke pcs, Superp meminta Anda mengatur "Weight per pcs" pada resep sebelum order dapat diselesaikan.

## Membatalkan prep order

1. Buka prep order berstatus **Pending**.
2. Pilih **Cancel prep order**.
3. Pada konfirmasi, pilih **Cancel prep order** lagi, atau **Keep prep order** untuk kembali.

Status berubah menjadi **Cancelled** dan tidak ada perubahan stok. Hanya order berstatus pending yang dapat diselesaikan atau dibatalkan. Order yang sudah selesai atau dibatalkan tidak dapat diedit atau dibuka kembali.

## Mencari prep order

Daftar **Prep orders** menampilkan **Number**, **Product**, **Status**, **Qty**, **Date**, dan **Created by**. Gunakan kolom pencarian untuk mencari berdasarkan produk. Untuk order pending, kolom **Qty** menampilkan target, dan untuk order yang sudah selesai menampilkan hasil aktual. Setiap order memiliki nomor urut pendek, seperti #10090.

## Siapa yang dapat melakukan ini

Izin diatur per peran di **HR**, di bawah **Settings**, lalu **Roles & permissions**, pada baris **Prep orders**:

- View mengizinkan peran membuka daftar dan order.
- Add mengizinkan peran membuat prep order.
- **Cancel** mengizinkan peran membatalkan order pending.
- **Complete (triggers stock)** mengizinkan peran menyelesaikan order, yaitu langkah yang mengubah stok.

Peran yang dibatasi pada sebuah station hanya dapat membuat prep order untuk resep dari station tersebut. Lihat [Pengguna dan peran](/help-center/users-and-roles).
