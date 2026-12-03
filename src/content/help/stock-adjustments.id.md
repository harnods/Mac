---
title: Penyesuaian stok
description: Catat stok masuk dan stok keluar secara manual, untuk satu item atau banyak sekaligus, dan lihat pengaruhnya pada jumlah on hand.
---
# Penyesuaian stok

## Apa itu penyesuaian stok

Penyesuaian stok (stock adjustment) adalah perubahan manual pada jumlah on hand sebuah ingredient atau asset. Anda memakainya saat stok bergerak karena alasan yang tidak tercatat otomatis oleh Superp, seperti susu yang rusak, sirup yang kedaluwarsa, atau stok pertama yang Anda masukkan untuk item baru. Setiap penyesuaian memiliki arah, **Stock in** atau **Stock out**, dan sebuah alasan.

Penyesuaian stok ada di aplikasi **Store** (rail di sisi paling kiri berpindah antara **Store** dan **HR**), di bawah **Inventory** pada menu kiri.

### Yang dapat Anda lakukan

- Menambah atau mengurangi stok banyak item dalam satu penyesuaian.
- Menyesuaikan satu item dengan cepat dari halamannya sendiri atau dari daftar Ingredients.
- Melihat kembali siapa yang menyesuaikan apa, kapan, dan mengapa.
- Mendiskusikan sebuah penyesuaian di komentarnya.

### Kapan memakai fitur lain

- Stok yang Anda beli dari supplier dicatat di [Pembelian](/help-center/purchases).
- Untuk mengoreksi stok setelah menghitungnya secara fisik, gunakan [stock count](/help-center/stock-count) atau [daily stock count](/help-center/daily-stock-count).
- Prep item tidak disesuaikan di sini. Stoknya berubah melalui [prep order](/help-center/prep-orders) dan penghitungan stok.

## Membuat penyesuaian stok

1. Di menu kiri, pilih **Inventory**, lalu **Stock adjustments**.
2. Pilih **New stock adjustment**.
3. Atur **Date**. Nilai awalnya hari ini dan dapat diubah ke hari sebelumnya. Kolom ini wajib diisi.
4. Pada **Direction**, pilih **Stock in** atau **Stock out**.
5. Pilih **Reason**. Kolom ini wajib diisi. Pilihannya bergantung pada arah:
   - Stock in: **Initial stock**, **Restock**, **Correction**, **Other**.
   - Stock out: **Wastage / spoilage**, **Expired**, **Sample / testing**, **Correction**, **Other**.
6. Pada **Items**, pilih kolom **Select item** dan centang satu atau beberapa item, lalu pilih **Select items**. Setiap item mendapat barisnya sendiri, dan satu item hanya dapat muncul sekali.
7. Untuk setiap baris, isi **Qty** dan pilih satuannya. Kolom **On hand** menampilkan stok saat ini dan **New on hand** menampilkan hasilnya nanti.
8. Pilih **Save**.

![Formulir New stock adjustment dengan arah, alasan, dan dua baris item yang menampilkan On hand dan New on hand](/help-media/stock-adjustments-01-new-adjustment.png)

Untuk menghapus baris, pilih ikon **Remove** di sisi kanannya. Untuk mengubah urutan, seret baris melalui pegangan di sisi kirinya.

> **Tips:** Gunakan **Initial stock** hanya untuk item yang belum memiliki stok.

> **Penting:** Stock out tidak boleh melebihi jumlah on hand, dan item yang sedang berada dalam stock count berstatus Counting tidak dapat disesuaikan sampai penghitungan itu selesai.

## Menyesuaikan satu item dengan cepat

Jika hanya satu item yang terlibat, Anda tidak memerlukan formulir lengkap.

1. Di menu kiri, pilih **Inventory**, lalu **Ingredients** atau **Assets**, dan buka itemnya.
2. Pada tab **Stock movements**, pilih **Manual stock in/out**.
3. Pada dialog **Adjust stock**, pilih **Stock in** atau **Stock out**.
4. Isi **Quantity** dan, jika item memiliki lebih dari satu satuan, **Unit**. Dialog menampilkan **New on hand** sebelum Anda menyimpan.
5. Pilih **Reason**, dan tambahkan **Note** jika ingin menjelaskan lebih lanjut.
6. Pilih **Save**.

![Dialog Adjust stock untuk satu ingredient dengan arah, jumlah, alasan, dan catatan](/help-media/stock-adjustments-02-adjust-stock-dialog.png)

Di daftar **Ingredients**, Anda dapat membuka dialog yang sama dengan memilih angka di kolom **On hand**.

Penyesuaian cepat disimpan sebagai penyesuaian stok biasa bertanggal hari ini, sehingga juga muncul di daftar **Stock adjustments**.

## Bagaimana penyesuaian mengubah stok

Menyimpan penyesuaian langsung memperbarui stok:

- **Stock in** menambahkan jumlahnya ke on hand item. **Stock out** menguranginya.
- Jika Anda mengisi jumlah dalam satuan lain, misalnya kg untuk item yang dicatat dalam g, Superp mengonversinya ke satuan item tersebut.
- Setiap item mendapat satu baris di tab **Stock movements** miliknya, berlabel **Stock in** atau **Stock out**, dengan alasan sebagai catatannya.

Penyesuaian tidak dapat diedit atau dihapus setelah disimpan. Jika Anda membuat kesalahan, catat penyesuaian baru dengan arah sebaliknya dan alasan **Correction**.

## Mencari dan meninjau penyesuaian

Daftar **Stock adjustments** menampilkan satu baris per penyesuaian, dengan kolom: **Number**, **Adjustment date**, **Items**, **Direction**, **Reason**, dan **Created**.

1. Gunakan filter **Direction** untuk hanya menampilkan **Stock in** atau **Stock out**.
2. Gunakan kolom pencarian untuk mencari berdasarkan item atau alasan.
3. Pilih nomor sebuah penyesuaian untuk membukanya.

![Daftar Stock adjustments yang difilter berdasarkan arah, menampilkan nomor, tanggal, item, arah, dan alasan](/help-media/stock-adjustments-03-list.png)

Halaman detail menampilkan **Direction**, **Adjustment date**, siapa yang membuatnya dan kapan (**Created**), serta **Reason**. Tab **Items** mencantumkan setiap item dengan **Qty in** atau **Qty out** dan **Unit**. Tab **Comments** adalah tempat tim Anda meninggalkan catatan tentang penyesuaian tersebut.

## Bagaimana penyesuaian diberi nomor

Setiap penyesuaian mendapat nomor urut pendek yang ditampilkan dengan tanda pagar, misalnya #10090. Semua item yang disimpan bersamaan memakai satu nomor yang sama, sehingga satu batch berisi sepuluh item adalah satu penyesuaian. Nomor ini menjadi kolom pertama di daftar dan judul halaman detail, seperti **Stock adjustment #10090**.

## Siapa yang dapat melakukan ini

Izin diatur per peran di **HR**, di bawah **Settings**, lalu **Roles & permissions**, pada baris **Stock adjustments**:

- View mengizinkan peran membuka daftar dan halaman detail.
- Add mengizinkan peran membuat penyesuaian. Peran dengan Add tetapi tanpa View hanya melihat tombol **New stock adjustment**.

Tombol **Manual stock in/out** dan angka **On hand** yang dapat diklik muncul untuk peran yang dapat mengedit jenis item tersebut (Edit pada **Ingredients** atau **Assets**), dan menyimpannya juga memerlukan Add pada **Stock adjustments**. Lihat [Pengguna dan peran](/help-center/users-and-roles).
