---
title: Daily stock count
description: Periksa item utama Anda terhadap penjualan setiap hari, dengan template item dan formula yang cukup diatur sekali.
---
# Daily stock count

## Apa itu daily stock count

Daily stock count adalah penghitungan singkat atas item yang paling penting, dilakukan sekali sehari setelah tutup. Superp menghitung berapa yang seharusnya tersisa dari setiap item berdasarkan stok awal dan penjualan hari itu, Anda mengisi jumlah yang benar-benar ada, dan perbedaannya tampil sebagai selisih. Menyelesaikan penghitungan mengatur stok on hand sesuai hasil hitungan Anda.

Fitur ini mencakup ingredient dan prep item. Untuk menghitung semuanya, termasuk asset, gunakan [stock count](/help-center/stock-count).

Daily stock count ada di aplikasi **Store** (rail di sisi paling kiri berpindah antara **Store** dan **HR**), di bawah **Inventory**, lalu **Daily stock count**. Formulanya ada di bawah **Settings**, lalu **Daily stock count**.

### Yang dapat Anda lakukan

- Menyimpan item yang Anda hitung setiap hari sebagai template.
- Menentukan formula dengan atribut Anda sendiri, seperti pembelian atau waste.
- Menghitung dalam satuan apa pun yang dimiliki item, seperti botol atau pack.
- Melihat selisih per item dan mencatat alasannya.

## Cara kerja angkanya

Untuk setiap item, penghitungan menampilkan:

- **Opening**: stok di awal hari. Superp mengambil on hand item saat penghitungan dibuat dan menambahkan kembali penjualan yang tercatat pada tanggal hitung.
- **Sold**: jumlah yang terpakai oleh [penjualan](/help-center/sales) yang tercatat hari itu, berdasarkan resep Anda.
- Atribut Anda: jumlah tambahan yang Anda isi per item, masing-masing ditambahkan atau dikurangkan.
- **Expected closing**: Opening dikurangi Sold, ditambah atau dikurangi setiap atribut.
- **Counted qty**: jumlah yang Anda hitung secara fisik.
- **Variance**: Counted qty dikurangi Expected closing. Angka negatif berarti stok kurang, angka positif berarti Anda menemukan lebih banyak.

## Menyiapkan formula

1. Di menu kiri, pilih **Settings**, lalu **Daily stock count**.
2. Pilih **Edit**.
3. Atur **Effective date**. Penghitungan mulai tanggal ini memakai formula baru, dan penghitungan sebelumnya tetap memakai formulanya sendiri.
4. Pada **Attributes**, pilih **Add attribute**, ketik **Name**, dan pilih **Effect**: **Add** atau **Subtract**. Misalnya, tambahkan Purchase dengan effect Add, dan Waste dengan effect Subtract. Gunakan ikon hapus untuk membuang sebuah atribut.
5. Periksa pratinjau formula di bagian bawah, lalu pilih **Save changes**.

![Drawer Edit daily stock count formula dengan effective date, atribut-atributnya, dan pratinjau formula](/help-media/daily-stock-count-01-edit-formula.png)

Tab **Formula details** menampilkan formula yang berlaku hari ini. Tab **Changelog** mencantumkan setiap versi dengan periodenya dan status: **Active**, **Scheduled**, atau **Inactive**. Versi yang tidak dipakai penghitungan mana pun dapat dihapus dari menu aksinya dengan **Delete**, kecuali jika itu satu-satunya formula.

> **Penting:** Setelah ada daily count yang memakai formula dari suatu tanggal, versi itu tidak dapat diubah. Atur effective date yang baru.

## Membuat daily count

1. Catat penjualan hari itu terlebih dahulu, agar **Sold** lengkap.
2. Di menu kiri, pilih **Inventory**, lalu **Daily stock count**.
3. Pilih **New daily count**.
4. Atur **Count date**. Kolom ini wajib diisi dan nilai awalnya hari ini.
5. Pada **Items to count**, centang itemnya, atau muat sebuah template (lihat di bawah).
6. Pilih **Save**.

![Formulir New daily stock count dengan count date, kolom item template, dan item yang dicentang](/help-media/daily-stock-count-02-new-daily-count.png)

Penghitungan terbuka dengan status **Draft**.

## Menggunakan template item

Template adalah kumpulan item yang tersimpan, sehingga Anda tidak perlu memilihnya satu per satu setiap hari.

- Untuk menyimpannya, centang itemnya, pilih **Save as template**, isi **Template name** (wajib), lalu pilih **Save template**. Jika nama itu sudah ada, tombolnya bertuliskan **Replace template** dan penyimpanan akan mengganti isinya.
- Untuk memakainya, pilih kolom **Load template** dan pilih sebuah template. Item di dalamnya langsung tercentang.
- Untuk menghapusnya, buka kolom **Load template** dan pilih ikon hapus di samping template.

## Melakukan penghitungan

1. Buka penghitungan dan pilih **Start counting**. Status berubah menjadi **Counting** dan kolom-kolomnya dapat diisi.
2. Jika ada penjualan yang dicatat setelah penghitungan dibuat, pilih **Refresh sold** untuk memperbarui **Sold** dan **Opening**.
3. Isi kolom atribut yang relevan, misalnya 2.000 pada Purchase untuk Fresh milk yang datang hari ini.
4. Di **Counted qty**, isi hasil hitungan Anda. Anda dapat mengetik penjumlahan seperti 250+250+120, dan isinya berubah menjadi hasilnya saat Anda menekan Enter atau meninggalkan kolom.
5. Pilih satuan yang Anda pakai saat menghitung dari kolom di sampingnya. Jika berbeda dari satuan stok item, Superp menampilkan jumlah hasil konversi di bawah kolom.
6. Jika **Variance** tidak nol, isi **Reason** untuk item tersebut.
7. Untuk memasukkan item yang terlewat, pilih **Add items**.

![Daily count yang sedang berjalan dengan Opening, Sold, kolom atribut, Expected closing, Counted qty, Variance, dan Reason](/help-media/daily-stock-count-03-counting.png)

Pilih **Save draft** kapan saja untuk menyimpan isian tanpa mengubah stok. Untuk kembali nanti, buka menu aksi pada baris di daftar dan pilih **Continue**.

## Menyelesaikan penghitungan dan apa yang terjadi setelahnya

Pilih **Finish counting**. Superp memeriksa bahwa setiap item memiliki counted qty dan setiap item yang memiliki selisih memiliki alasan.

Setelah selesai:

- Status berubah menjadi **Completed** dan penghitungan tidak dapat diedit lagi.
- **On hand** setiap item diatur sesuai jumlah hasil hitungan.
- Selisihnya ditulis ke tab **Stock movements** milik item sebagai baris **Daily stock count**, dengan alasan Anda sebagai catatannya.

Untuk meninjau penghitungan sebelumnya, pilih nomornya di daftar, atau pilih **View details** dari menu aksi pada baris. Gunakan tab **Comments** untuk catatan.

## Menghapus penghitungan

Penghitungan berstatus **Draft** atau **Counting** dapat dihapus dari menu aksi pada baris dengan **Delete**. Penghitungan yang sudah selesai tidak dapat dihapus, karena sudah menyesuaikan stok.

## Siapa yang dapat melakukan ini

Izin diatur per peran di **HR**, di bawah **Settings**, lalu **Roles & permissions**, pada baris **Daily stock count**:

- View mengizinkan peran membuka daftar, penghitungan yang sudah selesai, dan halaman formula.
- Add mengizinkan peran membuat penghitungan. Add atau Edit mengizinkan peran memulai, mengisi, menyimpan, dan menyelesaikannya.
- Edit diperlukan untuk mengubah formula serta menyimpan atau menghapus template.
- Delete mengizinkan peran menghapus penghitungan yang belum selesai.

Lihat [Pengguna dan peran](/help-center/users-and-roles).
