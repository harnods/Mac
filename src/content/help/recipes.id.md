---
title: Resep
description: Hubungkan produk atau prep item dengan bahannya, atur yield dan bahan pengganti, serta pahami siapa yang bisa melihat biaya resep dan station.
---
# Resep

## Apa itu resep

Resep menghubungkan satu item yang Anda buat dengan bahan yang dipakai beserta takarannya. Item tersebut bisa berupa produk yang Anda jual, misalnya Kopi Susu Aren, atau prep item yang disiapkan tim Anda lebih dulu, misalnya Palm sugar syrup. Setiap item hanya bisa punya satu resep, dan resep memakai nama item tersebut. Halaman **Recipes** ada di aplikasi **Store**. Rail di sisi paling kiri berpindah antara **Store** dan **HR**.

### Yang bisa Anda lakukan

- Mencatat bahan, jumlah, dan unit untuk setiap produk atau prep item.
- Mencatat bahan pengganti untuk suatu bahan.
- Menetapkan setiap resep ke station, misalnya Bar atau Kitchen.
- Melihat biaya resep, jika Anda Super admin.

## Mencari resep

1. Di menu kiri, pilih **Recipes**.
2. Gunakan filter **Type** (**For prep item** atau **Product**) atau filter **Station**, atau ketik di **Search recipes**. Filter **Station** muncul jika Anda punya lebih dari satu station.
3. Pilih **Column settings** untuk menampilkan atau menyembunyikan **Type**, **Station**, **Ingredients**, dan **Last updated**.
4. Pilih salah satu baris untuk membuka resep.

![Daftar Recipes dengan filter Type dan Station, kolom pencarian, dan tabel resep](/help-media/recipes-01-list.png)

## Membuat resep

1. Di menu kiri, pilih **Recipes**.
2. Pilih **New recipe**.
3. Pada **Recipe type**, pilih **For prep item** atau **Product**.
4. Pilih **Station**. Untuk menambah station baru, ketik namanya lalu pilih pilihan yang menawarkan untuk menambahkannya.
5. Pada **What are you making this recipe for?**, pilih **Select item** lalu pilih produk atau prep item. Kolom ini wajib diisi. Item yang sudah punya resep tidak ditampilkan. Jika item belum ada, ketik namanya lalu pilih pilihan **Create** yang memuat nama tersebut.
6. Isi **Yield per prep**, yaitu jumlah yang dihasilkan satu kali pembuatan. Kolom ini wajib diisi. Untuk prep item, pilih juga **Yield unit**.
7. Isi **Weight per pcs** dan **Weight unit** jika Anda ingin aplikasi menghitung berapa potong yang dihasilkan satu kali pembuatan.
8. Pada **Ingredients**, pilih **Select item**, centang satu atau beberapa item, lalu pilih tombol tambah, misalnya **Add 2 items**.
9. Untuk setiap bahan, isi jumlah dan pilih unitnya.
10. Pilih **Save**.

![Form New recipe dengan Recipe type, Station, item hasil, Yield per prep, dan bagian Ingredients](/help-media/recipes-02-new-recipe.png)

Contohnya, resep Kopi Susu Aren bisa berisi Espresso beans 18 g, Fresh milk 120 ml, dan Palm sugar syrup 20 ml.

Resep bertipe **For prep item** bisa memakai bahan dan prep item lain. Resep bertipe **Product** juga bisa memakai prep item, sehingga minuman bisa memakai sirup yang punya resep sendiri.

> **Tips:** Anda juga bisa mulai dari produk. Buka produknya, pilih tab **Recipe**, lalu **Create recipe**. Produknya sudah terisi otomatis. Lihat [Produk](/help-center/products).

### Menambah bahan yang belum ada

1. Di baris bahan, pilih **Select item** lalu ketik nama barunya.
2. Pilih pilihan **Create** yang memuat nama tersebut.
3. Di **New item**, periksa **Name**, pilih **Type** dan **Unit**, lalu pilih **Save**.

Kategori dan detail lainnya bisa diatur nanti dari halaman inventory. Lihat [Item inventory](/help-center/inventory-items).

### Mengurutkan atau menghapus bahan

- Seret pegangan di awal baris untuk mengubah urutannya (**Drag to reorder**).
- Pilih ikon tempat sampah di akhir baris untuk menghapusnya (**Remove ingredient**).

## Menambah bahan pengganti

Bahan pengganti (substitute) adalah item lain yang Anda catat sebagai pengganti suatu bahan, dengan jumlah dan unitnya sendiri.

1. Buka form resep. Di bawah bahan, cari **Substitutes**.
2. Pilih **Add substitute** lalu pilih item.
3. Isi jumlah dan pilih unit untuk bahan pengganti.
4. Untuk menghapusnya, pilih tanda X di sebelahnya (**Remove substitute**).
5. Pilih **Save** atau **Save changes**.

![Baris bahan di form resep dengan dua bahan terpilih dan satu bahan pengganti ditambahkan di bawah salah satunya](/help-media/recipes-03-add-ingredients.gif)

## Melihat resep

Buka resep untuk melihat tiga bagian.

- **Recipe info** menampilkan **Recipe type**, **Output**, **Station**, **Yield**, dan **Last updated**.
- **Ingredients** menampilkan setiap bahan beserta **Qty** dan **Unit**. Pilih nama bahan untuk melihat detailnya.
- **Cost** menampilkan **Total COGS**, biaya per unit, **Sell price**, dan **COGS %**.

![Halaman resep dengan bagian Recipe info, Ingredients, dan Cost](/help-media/recipes-04-detail-cost.png)

> **Penting:** Biaya bersifat rahasia. Kolom **Cost** dan bagian **Cost** hanya ditampilkan untuk role Super admin. Akses ini tidak bisa diberikan ke role lain.

Biaya memakai rata-rata harga beli setiap bahan. Jika suatu baris memakai sumber lain, catatan di bawah nominalnya menjelaskannya: **Last purchase cost**, **Est.** (biaya default yang diatur pada bahan, dipakai sebelum pembelian pertama), atau **From its own recipe** (prep item). Jika ada bahan yang belum punya data biaya, totalnya ditandai belum lengkap.

## Mengedit atau menghapus resep

1. Buka resepnya.
2. Pilih **Actions**, lalu **Edit**.
3. Ubah kolom yang diperlukan lalu pilih **Save changes**.

Untuk menghapus, pilih **Actions**, lalu **Delete**, kemudian **Delete recipe**. Resep yang dihapus tidak bisa dikembalikan.

### Mengubah beberapa resep sekaligus

1. Di daftar, centang kotak pada setiap resep.
2. Pilih **Bulk actions**.
3. Pilih **Move to** yang diikuti nama station, misalnya **Move to Bar**, atau pilih **Delete**.

## Cara station membatasi yang dilihat suatu role

Setiap resep bisa dimiliki satu station. Suatu role bisa dibatasi ke station tertentu dengan izin **Limit to Bar recipes**, **Limit to Kitchen recipes**, dan seterusnya, satu izin per station.

- Role tanpa batasan station melihat semua resep.
- Role yang dibatasi ke Bar melihat resep Bar dan resep tanpa station.
- Produk yang resepnya dimiliki station yang tidak bisa dibuka role tersebut juga disembunyikan dari daftar **Products**.
- Owner dan role Super admin selalu melihat semuanya.

Station dikelola di **Settings**, lalu **Stations**. Lihat [Kategori, unit, dan station](/help-center/categories-units-stations).

## Siapa yang bisa melakukan ini

Akses mengikuti izin **Recipes** pada role Anda. **View** menampilkan daftar dan halaman resep. **Add** menampilkan **New recipe**. **Edit** mengizinkan pengeditan dan pemindahan resep ke station lain. **Delete** mengizinkan penghapusan. Biaya resep hanya terlihat oleh role Super admin. Lihat [Pengguna dan role](/help-center/users-and-roles).
