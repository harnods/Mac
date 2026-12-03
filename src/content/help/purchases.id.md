---
title: Pembelian
description: Catat barang yang Anda beli, dari permintaan yang disetujui atau langsung, dan pahami pengaruhnya pada stok dan harga bahan.
---
# Pembelian

## Apa itu pembelian

Pembelian (purchase) adalah catatan bahan yang benar-benar Anda beli: apa, berapa banyak, dan berapa biayanya. Menyimpan pembelian langsung menambah jumlah tersebut ke stok dan memperbarui harga tiap bahan. Anda dapat mengisi pembelian dari permintaan pembelian yang disetujui, atau mencatatnya langsung tanpa permintaan.

Pembelian ada di aplikasi **Store**. Rail di sisi paling kiri berfungsi untuk berpindah antara **Store** dan **HR**.

### Yang dapat Anda lakukan

- Mencatat pembelian dari satu atau beberapa permintaan pembelian yang disetujui
- Mencatat pembelian langsung, tanpa permintaan
- Mengisi biaya per satuan atau biaya total tiap baris
- Membeli satu permintaan dalam beberapa pembelian dan melihat sisanya
- Membuka pembelian lama untuk melihat apa yang dibeli

## Mencatat pembelian dari permintaan

1. Di menu kiri, pilih **Purchasing**, lalu **Purchases**.
2. Pilih **New purchase**.

![Daftar Purchases dengan tombol New purchase](/help-media/purchases-01-list.png)

3. Di bagian **Purchase details**, pilih kolom **From purchase request**. Jendela **Select purchase request** terbuka.
4. Centang permintaan yang sedang Anda beli. Tiap baris menampilkan **Number** permintaan, **Request date**, **Approved date**, item yang disetujui, jumlah **Requested**, dan **Purchased / left**.
5. Pilih tombol konfirmasi, yang menampilkan jumlah permintaan yang Anda centang, misalnya **Confirm (1 selected)**. Item yang disetujui dari permintaan yang dicentang ditambahkan ke bagian **Items purchased**.

![Jendela Select purchase request dengan satu permintaan dicentang](/help-media/purchases-02-select-request.png)

6. Periksa **Transaction date**. Kolom ini wajib diisi dan awalnya berisi tanggal hari ini.
7. Pilih **Supplier**. Jika supplier belum ada di daftar, ketik namanya dan pilih opsi untuk menambahkannya sebagai supplier baru.
8. Untuk tiap baris, isi **Qty purchased** dan periksa **Unit**. Kolom **Requested** menunjukkan jumlah yang diminta, dan **Prev. purchased** menunjukkan jumlah yang sudah tercakup pembelian sebelumnya.
9. Isi **Cost** tiap baris dan pilih **Per unit** atau **Total**. Setiap baris yang memiliki jumlah harus memiliki biaya.
10. Pilih **Save**. Pembelian terbuka dan stok diperbarui.

![Formulir New purchase dengan baris yang terisi dari permintaan, menampilkan Qty purchased, Unit, dan Cost](/help-media/purchases-03-form.png)

Hanya item yang disetujui dari sebuah permintaan yang ikut terbawa. Permintaan bertanda **Partial** di jendela tersebut sudah dibeli sebagian, dan item yang sudah terbeli seluruhnya tampil dicoret. Untuk mengeluarkan sebuah permintaan, pilih tanda silang pada tag di bawah kolom, atau pilih **Clear all**.

> **Tips:** Jika jumlah atau satuan yang Anda beli berbeda dari yang diminta, kolom **Note (qty differs)** muncul di bawah baris tersebut. Gunakan untuk menjelaskan alasannya, misalnya "Supplier hanya punya 5 kg".

## Mencatat pembelian tanpa permintaan

1. Di menu kiri, pilih **Purchasing**, lalu **Purchases**.
2. Pilih **New purchase**.
3. Biarkan **From purchase request** kosong. Periksa **Transaction date** dan pilih **Supplier**.
4. Di bagian **Items purchased**, pilih **Ingredient**, lalu isi **Qty purchased**, **Unit**, dan **Cost**.
5. Pilih **Add item** untuk tiap bahan berikutnya. Untuk menghapus baris, pilih ikon tempat sampah (**Remove item**) di akhir baris.
6. Pilih **Save**.

Anda juga dapat menggabungkan keduanya: isi baris dari permintaan, lalu pilih **Add item** untuk barang tambahan yang Anda beli dalam perjalanan yang sama.

## Pengaruh pembelian pada stok dan harga

Saat Anda memilih **Save**, tiga hal terjadi untuk setiap baris:

- **Stok bertambah.** Jumlah ditambahkan ke stok bahan yang ada. Jika Anda membeli dalam satuan lain, misalnya karton, jumlahnya dikonversi dulu ke satuan bahan tersebut.
- **Harga pembelian terakhir diperbarui.** Nilainya menjadi biaya baris ini, dihitung per satuan bahan tersebut.
- **Harga pembelian rata-rata dihitung ulang** dari semua pembelian bahan tersebut yang memiliki biaya.

Contoh: Espresso beans disimpan dalam kg dan Anda membeli 5 kg dengan **Total** Rp1.250.000. Stok bertambah 5 kg dan harga pembelian terakhir menjadi Rp250.000 per kg. Harga ini menjadi dasar biaya resep Anda. Lihat [Item inventaris](/help-center/inventory-items) dan [Resep](/help-center/recipes).

> **Penting:** Pembelian tidak memiliki tahap draf atau persetujuan. Pembelian langsung berlaku begitu disimpan, dan halaman ini tidak menyediakan edit atau hapus untuk pembelian yang sudah disimpan. Periksa jumlah dan biaya sebelum memilih **Save**. Jika stok menjadi keliru, perbaiki dengan [penyesuaian stok](/help-center/stock-adjustments).

## Melihat pembelian

1. Di menu kiri, pilih **Purchasing**, lalu **Purchases**.
2. Pilih sebuah baris, atau pilih menu **Actions** di akhir baris lalu **View details**.

Pembelian menampilkan **Transaction date**, **Supplier**, permintaan asalnya (**From request**), dan siapa yang membuatnya. Di bagian **Purchased items** Anda melihat tiap item dengan jumlah **Requested** dan **Purchased**, serta catatan yang ditulis pada baris tersebut. Gunakan kolom pencarian di atas tabel untuk mencari item dalam pembelian yang panjang.

![Halaman detail pembelian dengan ringkasan dan tabel Purchased items](/help-media/purchases-04-detail.png)

Kolom **Cost** dan **Total cost** bersifat rahasia. Hanya peran Super admin yang melihatnya setelah pembelian disimpan.

Di daftar, pilih **Column settings** untuk menampilkan atau menyembunyikan kolom **From request**, **Items**, **Transaction date**, **Recorded**, dan **Note**. **Recorded** tersembunyi sampai Anda mengaktifkannya.

## Penomoran

Setiap pembelian mendapat nomor urut sendiri saat disimpan, ditampilkan dengan tanda pagar di kolom **Number** dan di judul halaman, misalnya Purchase #10090. Pembelian dan permintaan pembelian dinomori secara terpisah. Kolom **From request** menampilkan nomor tiap permintaan yang menjadi sumber pembelian.

## Siapa yang dapat melakukan ini

Akses diatur per peran di **HR**, pada **Settings**, lalu **Roles & permissions**, di baris **Purchasing**.

- **Record purchases**: diperlukan untuk melihat tombol **New purchase** dan menyimpan pembelian.
- **Approve / reject**: diperlukan untuk menyetujui item permintaan agar dapat dipilih di **From purchase request**. Lihat [Permintaan pembelian](/help-center/purchase-requests).
- Biaya pada pembelian yang sudah disimpan hanya ditampilkan untuk peran Super admin.

Lihat [Pengguna dan peran](/help-center/users-and-roles) untuk mengubah apa yang dapat dilakukan sebuah peran.
