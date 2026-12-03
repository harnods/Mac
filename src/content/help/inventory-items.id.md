---
title: Item inventaris
description: Siapkan ingredient, asset, dan prep item beserta satuan, supplier, dan angka stoknya, lalu jaga daftarnya tetap rapi.
---
# Item inventaris

## Apa itu item inventaris

Item inventaris adalah barang yang disimpan kafe Anda sebagai stok. Superp membaginya ke dalam tiga daftar agar setiap daftar hanya menampilkan hal yang relevan. Ketiganya ada di aplikasi **Store** (rail di sisi paling kiri berpindah antara **Store** dan **HR**), di bawah **Inventory** pada menu kiri.

- **Ingredients** adalah bahan yang dipakai resep, seperti Espresso beans, Fresh milk, atau Matcha powder.
- **Assets** adalah barang di luar resep yang Anda simpan dan hitung, seperti Paper cup 12oz. Asset dapat memiliki merek, station, dan foto.
- **Prep items** adalah barang yang dibuat sendiri oleh kru dari ingredient, seperti Cold brew concentrate. Stoknya bertambah saat sebuah [prep order](/help-center/prep-orders) diselesaikan.

### Yang dapat Anda lakukan

- Menambahkan item satu per satu atau mengimpor banyak item dari spreadsheet.
- Mengatur satuan pencatatan stok dan satuan pembelian.
- Melihat jumlah stok dan setiap pergerakan di baliknya.
- Menautkan supplier ke ingredient.
- Meninjau siapa yang mengubah item, dan menghapus item yang tidak lagi dipakai.

## Menambahkan ingredient

1. Di menu kiri, pilih **Inventory**, lalu **Ingredients**.
2. Pilih **New ingredient**.
3. Isi **Name**. Kolom ini wajib diisi.
4. Pilih **Category** dan **Unit**. Anda dapat mengetik kategori atau satuan baru langsung di kolomnya untuk membuatnya saat itu juga. Unit adalah satuan pencatatan stok, misalnya g untuk Espresso beans.
5. Pilih **Save**.

![Formulir New ingredient dengan Name, Category, dan Unit yang sudah terisi](/help-media/inventory-items-01-new-ingredient.png)

Asset dan prep item dibuat dengan cara yang sama: buka **Assets** lalu pilih **New asset**, atau buka **Prep items** lalu pilih **New prep item**. Formulir asset juga memiliki **Brand**, **Station**, dan **Photo**. Formulir prep item hanya memiliki **Name** dan **Unit**.

> **Tips:** Kategori, satuan, dan station juga dapat dikelola di **Settings**. Lihat [Kategori, satuan, dan station](/help-center/categories-units-stations).

## Mengatur satuan pembelian dan biaya default

Kolom ini hanya muncul di formulir ingredient untuk peran Super admin, karena biaya bersifat rahasia.

1. Buka formulir ingredient (baru, atau **Actions** lalu **Edit**).
2. Centang **Use purchase unit** jika Anda membeli ingredient dalam satuan yang berbeda dari satuan pencatatannya.
3. Pilih **Purchase unit**. Untuk satuan standar seperti kg bagi item yang dicatat dalam g, Superp menampilkan konversinya secara otomatis. Untuk satuan khusus seperti pack, isi **Quantity per** satuan tersebut. Kolom ini wajib diisi.
4. Isi **Default purchase cost** dan pilih satuannya di **Per**, misalnya Rp185.000 per kg.
5. Pilih **Save** atau **Save changes**.

## Mengimpor item dari spreadsheet

1. Buka **Ingredients**, **Assets**, atau **Prep items**, lalu pilih **Import**.
2. Pada langkah **Upload**, pilih **Upload file** (XLSX, XLS, dan CSV) atau **Paste from spreadsheet**.
3. Pada langkah **Map**, pilih kolom yang berisi **Name** dan **Unit**. Keduanya wajib. Untuk ingredient dan asset, Anda juga dapat memetakan **Category**.
4. Pada langkah **Preview**, periksa baris-barisnya, lalu pilih tombol **Import**.
5. Pilih **Done**.

## Membaca angka stok

Buka sebuah item dengan memilih namanya di daftar. Bagian **Stock** menampilkan:

- **On hand**: jumlah yang secara fisik ada di kafe.
- **Reserved**: jumlah yang disisihkan.
- **Available**: on hand dikurangi reserved.

Ingredient menampilkan ketiganya. Asset hanya menampilkan **Available**, dan prep item menampilkan stoknya di bagian **Prep item info** serta di daftar. Jika sebuah item memiliki lebih dari satu satuan, gunakan pemilih satuan di samping judul **Stock** untuk melihat angka dalam satuan lain. Di daftar, buka menu aksi pada baris dan pilih **View in** diikuti satuannya.

![Halaman detail ingredient yang menampilkan bagian Ingredient info dan Stock](/help-media/inventory-items-02-ingredient-detail.png)

Tab **Stock movements** mencantumkan setiap perubahan: pembelian, stock in dan stock out, prep order, dan stock count, masing-masing dengan jumlah on hand setelahnya.

## Menambahkan konversi satuan ke ingredient

Gunakan konversi jika Anda menghitung atau memakai ingredient dalam satuan yang bukan satuan standar, misalnya botol.

1. Buka ingredient dan pilih tab **Unit conversions**.
2. Pilih **Add unit conversion**.
3. Pilih **Conversion unit**, lalu isi **Quantity** dan **Unit** yang setara dengannya.
4. Pilih **Save**.

## Menautkan supplier ke ingredient

1. Buka ingredient dan pilih tab **Suppliers**.
2. Pilih **Add supplier**.
3. Pilih **Supplier**, misalnya CV Sumber Kopi. Jika ingredient sudah memiliki supplier, Anda dapat mencentang **Set as primary supplier**.
4. Pilih **Add supplier**. Supplier utama ditandai dengan tag **Primary**.

![Tab Suppliers pada ingredient dengan satu supplier bertanda Primary](/help-media/inventory-items-03-suppliers-tab.png)

Untuk mengubahnya nanti, buka menu aksi pada baris dan pilih **Set as primary** atau **Remove**. Dari daftar **Ingredients**, Anda juga dapat mencentang beberapa baris, memilih **Bulk actions**, lalu **Add supplier**. Data supplier sendiri dikelola di [Supplier](/help-center/suppliers).

## Mengedit item

1. Buka item, pilih **Actions**, lalu **Edit**.
2. Ubah kolomnya dan pilih **Save changes**.

Setelah sebuah item memiliki transaksi, **Unit** hanya dapat diubah ke satuan yang kompatibel, misalnya g ke kg.

Untuk mengubah kategori atau station banyak item sekaligus, centang baris-barisnya di daftar, pilih **Bulk actions**, lalu **Edit**. Biarkan kolom pada **Keep unchanged** untuk melewatinya.

## Meninjau changelog

Buka item dan pilih tab **Changelog** untuk melihat apa yang diubah, oleh siapa, dan kapan. Baris di bawah info item juga menunjukkan siapa yang terakhir memperbaruinya.

## Menghapus item

1. Buka item, pilih **Actions**, lalu **Delete**.
2. Konfirmasi dengan **Delete item**.

Anda juga dapat menghapus dari daftar: gunakan menu aksi pada baris, atau centang beberapa baris dan pilih **Bulk actions**, lalu **Delete**.

> **Penting:** Item yang dihapus tidak dapat dipulihkan. Item tersebut hilang dari daftar, sedangkan resep, pembelian, dan riwayat stok yang pernah memakainya tetap menyimpan catatannya. Arsip hanya tersedia untuk [produk](/help-center/products), tidak untuk ingredient, asset, atau prep item.

## Siapa yang dapat melakukan ini

Setiap daftar memiliki izinnya sendiri di **HR**, di bawah **Settings**, lalu **Roles & permissions**: **Ingredients**, **Assets**, dan **Prep items**, masing-masing dengan View, Add, Edit, dan Delete. Add menampilkan tombol **New** dan **Import**, Edit mengizinkan pengeditan dan konversi satuan, Delete mengizinkan penghapusan. Supplier pada ingredient dapat dikelola dengan Edit pada **Ingredients** atau dengan izin Purchasing. Kolom biaya hanya terlihat oleh peran Super admin. Lihat [Pengguna dan peran](/help-center/users-and-roles).
