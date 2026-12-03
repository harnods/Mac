---
title: Kategori, unit, dan station
description: Siapkan data master yang dipakai bersama: kategori bahan, aset, dan produk, unit dan konversi unit, serta station seperti Bar dan Kitchen.
---
# Kategori, unit, dan station

## Apa itu data master

Data master adalah daftar singkat yang dipakai bersama oleh item Anda. Kategori mengelompokkan item, unit menentukan cara item dihitung atau diukur, dan station adalah tempat di kafe Anda untuk membuat atau menyimpan sesuatu, misalnya Bar dan Kitchen. Anda menyiapkannya sekali, lalu memilihnya saat menambah produk, bahan, aset, dan resep.

Semua halaman ini ada di aplikasi **Store**, di bawah **Settings** pada menu kiri. Rail di sisi paling kiri berpindah antara **Store** dan **HR**.

### Yang bisa Anda lakukan

- Menyimpan daftar kategori terpisah untuk bahan, aset, dan produk.
- Menambah unit sendiri, misalnya bag atau bottle.
- Memberi tahu aplikasi cara unit pembelian dikonversi ke unit hitung Anda.
- Menambah station dan melihat berapa item yang memakai tiap station.

## Mengelola kategori

Ada tiga halaman kategori: **Ingredients categories**, **Asset categories**, dan **Product categories**. Cara kerjanya sama, dan setiap daftar terpisah.

### Menambah kategori

1. Di menu kiri, pilih **Settings**, lalu **Product categories** (atau salah satu dari dua lainnya).
2. Pilih **New category**.
3. Isi **Name**. Kolom ini wajib diisi.
4. Pilih **Save**.

![Dialog New category dengan kolom Name serta tombol Cancel dan Save](/help-media/categories-units-stations-02-new-category.png)

Kolom **Items** menampilkan jumlah item yang memakai tiap kategori. Ketik di **Search categories** untuk mencarinya, dan pilih **Column settings** untuk menampilkan **Last updated**.

![Halaman Product categories dengan kolom Name dan Items serta tombol New category](/help-media/categories-units-stations-01-product-categories.png)

> **Tips:** Anda juga bisa menambah kategori saat mengisi produk, bahan, atau aset. Ketik nama baru di kolom **Category** lalu pilih pilihan yang menawarkan untuk menambahkannya sebagai kategori baru.

### Mengganti nama atau menghapus kategori

1. Pada barisnya, buka menu **Actions** (tiga titik).
2. Pilih **Edit**, ubah **Name**, lalu pilih **Save changes**. Atau pilih **Delete**, lalu **Delete** sekali lagi untuk konfirmasi.

Saat Anda menghapus kategori, item di dalamnya tidak ikut terhapus. Item tersebut menjadi tanpa kategori.

### Kategori default Uncategorized

Setiap daftar punya satu kategori default, yaitu Uncategorized. Kategori ini tidak punya menu **Actions**, jadi tidak bisa diganti namanya atau dihapus.

## Mengelola unit

### Menambah unit

1. Di menu kiri, pilih **Settings**, lalu **Units**.
2. Pilih **New unit**.
3. Isi **Code**, misalnya bag. Kolom ini wajib diisi dan memuat maksimal 20 karakter.
4. Pilih **Save**.

![Halaman Units dengan kolom Code, Type, dan Conversion](/help-media/categories-units-stations-03-units.png)

Kolom **Type** menampilkan **System** untuk unit bawaan dan **Custom** untuk unit yang Anda tambahkan. Kolom **Conversion** menampilkan konversi yang sudah dikenali aplikasi: g ke kg dan ml ke l, dua arah.

> **Tips:** Anda juga bisa menambah unit dari kolom **Unit** di form. Ketik kode barunya lalu pilih pilihan untuk membuatnya.

### Mengganti nama unit

1. Pada unit **Custom**, buka menu **Actions** (tiga titik) lalu pilih **Edit**.
2. Ubah **Code** lalu pilih **Save changes**.

> **Penting:** Unit yang sudah dipakai oleh item, resep, atau pembelian tidak bisa diganti namanya. Unit System tidak bisa diubah, dan halaman Units tidak punya aksi hapus.

## Menambah konversi unit pada bahan

Konversi unit memberi tahu aplikasi hubungan suatu unit dengan unit dasar satu bahan. Contohnya, CV Sumber Kopi menjual Espresso beans per bag, tetapi Anda menghitungnya dalam gram, jadi Anda menambahkan 1 bag = 1.000 g. Konversi diatur per bahan, di halaman bahan.

1. Di menu kiri, pilih **Inventory**, lalu **Ingredients**.
2. Buka bahannya, misalnya Espresso beans.
3. Pilih tab **Unit conversions**.
4. Pilih **Add unit conversion**.
5. Pilih **Conversion unit**, misalnya bag. Kolom ini wajib diisi.
6. Isi **Quantity** dan pilih **Unit** tujuan konversinya, misalnya 1.000 dan g. **Quantity** wajib diisi. Baris di bawah kolom menampilkan hasilnya, misalnya "1 bag = 1.000 g".
7. Pilih **Save**.

![Dialog Add unit conversion di halaman bahan, dengan Conversion unit, Quantity, dan Unit](/help-media/categories-units-stations-04-unit-conversion.png)

Unit konversi harus berbeda dari unit dasar bahan, dan harus berujung ke unit dasar tersebut. Satu bahan hanya bisa punya satu konversi per unit.

Untuk menghapus konversi, buka menu **Actions** pada barisnya, pilih **Delete**, lalu konfirmasi. Lihat [Item inventory](/help-center/inventory-items) untuk informasi lain tentang bahan.

## Mengelola station

Station dipakai di beberapa tempat:

- Pada produk, docket pesanan dicetak di printer station produk tersebut.
- Pada resep, station menentukan role mana yang bisa membukanya. Lihat [Resep](/help-center/recipes).
- Pada aset, station adalah tempat aset disimpan.

### Menambah station

1. Di menu kiri, pilih **Settings**, lalu **Stations**.
2. Pilih **New station**.
3. Isi **Name**, misalnya Bar. Kolom ini wajib diisi.
4. Pilih **Save**.

![Halaman Stations dengan Bar dan Kitchen, kolom Items, dan tombol New station](/help-media/categories-units-stations-05-stations.png)

Kolom **Items** menampilkan jumlah item yang ditempatkan atau dibuat di tiap station. Ketik di **Search stations** untuk mencarinya.

> **Tips:** Anda juga bisa menambah station dari kolom **Station** pada produk atau resep. Ketik nama barunya lalu pilih pilihan yang menawarkan untuk menambahkannya sebagai station baru.

### Mengganti nama atau menghapus station

1. Pada barisnya, buka menu **Actions** (tiga titik).
2. Pilih **Edit**, ubah **Name**, lalu pilih **Save changes**. Atau pilih **Delete**, lalu **Delete** sekali lagi untuk konfirmasi.

Station yang masih dipakai oleh item atau resep tidak bisa dihapus. Pindahkan dulu item dan resep tersebut ke station lain.

## Siapa yang bisa melakukan ini

Setiap daftar punya izin sendiri pada role Anda, yaitu **View**, **Add**, **Edit**, dan **Delete**:

- **Categories** mencakup ketiga halaman kategori.
- **Units** mencakup halaman Units. Di halaman ini, unit punya aksi **Add** dan **Edit**.
- **Stations** mencakup halaman Stations.

Konversi unit adalah bagian dari bahan, jadi memerlukan izin **Edit** untuk **Ingredients**. Role diatur di aplikasi **HR**. Lihat [Pengguna dan role](/help-center/users-and-roles).
