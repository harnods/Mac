---
title: Stock count
description: Jalankan stock opname penuh. Pilih item, cetak lembar hitung, isi hasil hitungan, dan biarkan Superp memperbarui stok on hand.
---
# Stock count

## Apa itu stock count

Stock count (stock opname) adalah saat kru Anda menghitung secara fisik barang yang ada di rak dan membandingkannya dengan catatan Superp. Saat penghitungan diselesaikan, jumlah hasil hitungan menjadi stok on hand yang baru, sehingga sistem kembali sesuai dengan kenyataan. Di aplikasi, satu tugas penghitungan disebut cycle count, dan Anda memilih item yang dicakupnya setiap kali.

Stock count ada di aplikasi **Store** (rail di sisi paling kiri berpindah antara **Store** dan **HR**), di bawah **Inventory**, lalu **Stock count**.

### Yang dapat Anda lakukan

- Menghitung ingredient, asset, dan prep item dalam satu tugas.
- Mencetak lembar hitung untuk diisi kru dengan tangan.
- Menyimpan draf dan melanjutkannya nanti.
- Melihat selisih per item dan menyimpan catatan tentangnya.

Untuk pemeriksaan cepat di akhir hari atas item yang cepat bergerak terhadap penjualan, gunakan [daily stock count](/help-center/daily-stock-count).

## Memulai penghitungan

1. Di menu kiri, pilih **Inventory**, lalu **Stock count**.
2. Pilih **New cycle count**.
3. Pada **Items to count**, centang item yang ingin dihitung. Gunakan filter **Category** dan **Type** atau kolom pencarian untuk mempersempit daftar, dan kotak centang di header untuk memilih semua item yang terlihat. Kolom **Last counted** menunjukkan kapan setiap item terakhir dihitung.
4. Pilih **Save**.

![Halaman New cycle count dengan item yang dicentang serta filter Category dan Type di atas tabel](/help-media/stock-count-01-new-cycle-count.png)

Penghitungan terbuka dengan status **Draft**. Satu item hanya dapat berada dalam satu penghitungan yang belum selesai, jadi selesaikan atau hapus penghitungan lama terlebih dahulu jika Superp memberi tahu bahwa sebuah item sudah ada di dalamnya.

> **Tips:** Jika stok berubah saat halaman terbuka, pilih **Refresh data** untuk memuat ulang daftar item dan angka on hand.

## Mencetak lembar dan mulai menghitung

1. Pada penghitungan berstatus draf, pilih **Print stock cards** untuk mencetak **Stock count sheet**. Lembar ini mencantumkan setiap item dengan satuan dan jumlah sistemnya, dengan kolom kosong untuk **Counted qty**, **In-use qty**, dan **Note**.
2. Untuk menambahkan item yang terlewat, pilih **Add items**, centang itemnya, lalu pilih **Add items** lagi.
3. Saat kru siap, pilih **Start counting**.

Status berubah menjadi **Counting**, waktu mulai dicatat, dan kolom jumlah dapat diisi.

> **Penting:** Selama penghitungan berstatus Counting, item di dalamnya tidak dapat menerima [penyesuaian stok](/help-center/stock-adjustments). Selesaikan penghitungan terlebih dahulu.

## Mengisi jumlah hasil hitungan

Untuk setiap item, tabel menampilkan **System qty**, yaitu stok yang tercatat di Superp. Isi apa yang Anda temukan:

1. Di **Counted qty**, isi jumlah stok yang utuh dan belum dibuka lalu pilih satuannya, misalnya 3 kg Espresso beans.
2. Di **In-use qty**, isi sisa dalam kemasan yang sudah dibuka lalu pilih satuannya, misalnya 400 g.
3. Superp menjumlahkan keduanya dan menampilkan **Variance**: total hasil hitungan dikurangi jumlah sistem. Selisih negatif berarti stok kurang, selisih positif berarti Anda menemukan lebih banyak dari perkiraan.
4. Tambahkan **Note** pada baris jika sebuah selisih perlu dijelaskan.

![Penghitungan yang sedang berjalan menampilkan System qty, Counted qty, In-use qty, Variance, dan Note untuk setiap item](/help-media/stock-count-02-counting.png)

Anda dapat mengetik penjumlahan langsung di kolom jumlah, seperti 250+250+120 atau 2x12. Tekan Enter atau tinggalkan kolomnya, dan isinya berubah menjadi hasilnya.

Kolom **Progress** di bagian atas menunjukkan berapa item yang sudah memiliki jumlah, misalnya 12/20 items. Gunakan kolom pencarian di atas tabel untuk langsung menuju sebuah item.

## Menyimpan draf atau menyelesaikan

- Pilih **Save draft** untuk menyimpan isian sejauh ini tanpa mengubah stok. Anda dapat meninggalkan halaman dan kembali nanti: di daftar, buka menu aksi pada baris dan pilih **Continue**.
- Pilih **Finish counting** saat setiap item sudah memiliki jumlah. Jika ada yang kosong, Superp menandainya dan meminta Anda mengisi counted qty untuk setiap item sebelum menyelesaikan.

Saat diselesaikan, status berubah menjadi **Completed**, dan waktu selesai beserta orangnya dicatat.

## Apa yang terjadi pada stok saat diselesaikan

- Untuk setiap item, total hasil hitungan menjadi **On hand** yang baru.
- Selisihnya ditulis ke tab **Stock movements** milik item sebagai baris **Stock count**, yang tertaut kembali ke penghitungan tersebut.
- Item yang tidak Anda masukkan ke dalam penghitungan tidak berubah.

## Meninjau penghitungan yang sudah selesai

1. Di daftar **Stock counts**, gunakan filter **Status** (**Draft**, **Counting**, **Completed**) atau cari berdasarkan catatan.
2. Pilih nomor penghitungan, atau buka menu aksi pada baris dan pilih **View details**.

![Stock count yang sudah selesai, mencantumkan System qty, Counted qty, dan Variance per item](/help-media/stock-count-03-completed.png)

Halaman menampilkan **Status**, siapa yang membuat (**Created**), memulai (**Started**), dan menyelesaikan (**Finished**) penghitungan beserta waktunya, serta tabel berisi **Item**, **Category**, **System qty**, **Counted qty**, **Variance**, **Unit**, dan **Note**. Tab **Comments** digunakan untuk catatan dari tim Anda.

## Aturan edit dan hapus

- **Draft**: Anda dapat menambah item, mulai menghitung, atau menghapus penghitungan.
- **Counting**: Anda dapat mengisi jumlah, menambah item, menyimpan draf, menyelesaikan, atau menghapus penghitungan.
- **Completed**: jumlahnya sudah final dan penghitungan tidak dapat dihapus, karena sudah menyesuaikan stok. Anda masih dapat mengubah catatan sebuah item dengan ikon **Edit note**.

Untuk menghapus penghitungan yang belum selesai, buka menu aksi pada baris di daftar, pilih **Delete**, lalu konfirmasi. Penghitungan yang dihapus tidak dapat dipulihkan.

Jika penghitungan yang sudah selesai ternyata keliru, perbaiki stok dengan penghitungan baru atau [penyesuaian stok](/help-center/stock-adjustments).

## Siapa yang dapat melakukan ini

Izin diatur per peran di **HR**, di bawah **Settings**, lalu **Roles & permissions**, pada baris **Stock counts**:

- View mengizinkan peran membuka daftar dan penghitungan yang sudah selesai.
- Add mengizinkan peran membuat penghitungan. Add atau Edit mengizinkan peran menambah item, mulai menghitung, mengisi jumlah, menyimpan draf, dan menyelesaikan.
- Delete mengizinkan peran menghapus penghitungan yang belum selesai.

Peran dengan Add tetapi tanpa View dapat membuat dan mengisi penghitungan, tetapi tidak dapat membukanya lagi setelah selesai. Lihat [Pengguna dan peran](/help-center/users-and-roles).
