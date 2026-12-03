---
title: Permintaan pembelian
description: Ajukan pembelian bahan atau aset, setujui atau tolak tiap item, dan pantau permintaan sampai menjadi pembelian.
---
# Permintaan pembelian

## Apa itu permintaan pembelian

Permintaan pembelian (purchase request) adalah daftar item yang diminta tim Anda untuk dibeli, misalnya saat Espresso beans atau Fresh milk mulai menipis. Seseorang membuat permintaan, penyetuju memutuskan tiap item, lalu item yang disetujui dapat dicatat sebagai pembelian. Permintaan tidak mengubah stok. Stok baru berubah saat pembelian disimpan.

Permintaan pembelian ada di aplikasi **Store**. Rail di sisi paling kiri berfungsi untuk berpindah antara **Store** dan **HR**.

### Yang dapat Anda lakukan

- Meminta bahan dan aset, lengkap dengan jumlah dan satuan tiap item
- Menyimpan permintaan sebagai draf dan mengirimkannya nanti
- Menyetujui atau menolak tiap item, menyesuaikan jumlahnya, dan menentukan supplier
- Mengubah item yang disetujui menjadi pembelian
- Memfilter dan mencari daftar permintaan

## Membuat permintaan pembelian

1. Di menu kiri, pilih **Purchasing**, lalu **Purchase requests**.
2. Pilih **New purchase request**.

![Daftar Purchase requests dengan tombol New purchase request](/help-media/purchase-requests-01-list.png)

3. Di bagian **Items to purchase**, buka kolom **Item**. Ketik untuk mencari, centang semua item yang Anda butuhkan, lalu pilih **Add items**. Setiap item yang dicentang mendapat barisnya sendiri.
4. Untuk tiap baris, isi jumlah dan pilih **Unit**. Daftar satuan mencakup satuan kemasan milik item tersebut, seperti dus atau karton, jika sudah diatur pada item.
5. Periksa baris keterangan di bawah tiap item. Di sana tampil stok **On hand**, **Reserved**, dan **Available** sehingga Anda dapat memperkirakan jumlah yang perlu diminta.
6. Isi **Note** jika penyetuju memerlukan keterangan tambahan.
7. Pilih **Submit request**. Permintaan muncul di daftar dengan status **Pending**.

![Formulir New purchase request dengan dua baris item dan keterangan stok di bawahnya](/help-media/purchase-requests-02-form.png)

Untuk mengubah urutan baris, seret pegangan di awal baris. Untuk menghapus baris, pilih ikon tempat sampah (**Remove item**) di akhir baris. Satu item hanya dapat muncul sekali dalam satu permintaan.

> **Tips:** Belum siap? Pilih **Save as draft**. Draf dapat disimpan tanpa jumlah atau satuan, tetapi setiap item harus memiliki keduanya sebelum dapat dikirim.

## Mengedit atau mengirim draf

Hanya draf yang dapat diedit. Setelah permintaan dikirim, itemnya diubah oleh penyetuju langsung di daftar.

1. Di daftar **Purchase requests**, cari permintaan dengan status **Draft**.
2. Pilih menu **Actions** di akhir baris.
3. Pilih **Edit draft** untuk mengubah item atau catatan, lalu pilih **Save as draft** atau **Submit request**.
4. Untuk mengirim draf apa adanya, pilih **Submit request** langsung dari menu **Actions**.

Anda dapat mengedit dan mengirim draf milik Anda sendiri. Pengguna yang dapat menyetujui dapat melakukannya untuk draf mana pun.

## Menyetujui atau menolak item

Persetujuan dilakukan per item, bukan untuk seluruh permintaan. Tidak ada halaman detail terpisah: semuanya dilakukan di daftar.

1. Di daftar **Purchase requests**, pilih sebuah baris untuk membuka item di dalamnya.
2. Untuk tiap item, tinjau **Requested** dan **Available at request**. Kolom kedua adalah stok tersedia pada saat permintaan dibuat, sehingga nilainya tetap walaupun stok berubah kemudian.
3. Jika perlu, ubah jumlah yang diminta. Perubahan tersimpan saat Anda meninggalkan kolom tersebut.
4. Pilih **Supplier** untuk item tersebut. Jika supplier belum ada di daftar, ketik namanya dan pilih opsi untuk menambahkannya sebagai supplier baru.
5. Pilih **Approve** atau **Reject**.

![Permintaan yang dibuka, menampilkan item dengan kolom Supplier serta tombol Approve dan Reject](/help-media/purchase-requests-03-approve-items.png)

Keputusan dapat diubah setelahnya: item yang sudah disetujui tetap menampilkan **Reject**, dan item yang ditolak tetap menampilkan **Approve**.

## Memahami status

- **Draft**: Sudah disimpan tetapi belum dikirim. Hanya draf yang dapat diedit.
- **Pending**: Sudah dikirim, dan belum ada item yang diputuskan.
- **Partial**: Sebagian item sudah diputuskan, sisanya masih menunggu.
- **Approved**: Semua item sudah diputuskan dan setidaknya satu disetujui.
- **Rejected**: Semua item ditolak.

Jika permintaan berisi lebih dari satu item, baris kecil di bawah status menunjukkan berapa yang disetujui, misalnya "2/3 approved".

## Mengubah permintaan menjadi pembelian

Item yang disetujui dibeli melalui pembelian.

1. Di menu kiri, pilih **Purchasing**, lalu **Purchases**.
2. Pilih **New purchase**.
3. Di **From purchase request**, centang satu atau beberapa permintaan. Item yang disetujui akan terisi otomatis.

Hanya item yang disetujui yang ikut terbawa. Satu permintaan dapat dibeli dalam beberapa pembelian: pemilih menampilkan berapa banyak tiap item yang sudah dibeli dan berapa sisanya. Lihat [Pembelian](/help-center/purchases) untuk langkah lengkapnya.

## Mencari permintaan

- Gunakan filter **Status** untuk menampilkan hanya permintaan **Draft**, **Pending**, **Approved**, atau **Rejected**.
- Gunakan kolom pencarian untuk mencari permintaan berdasarkan catatannya.
- Pilih **Column settings** untuk menampilkan atau menyembunyikan kolom **Status**, **Requestor**, **Request date**, **Items**, dan **Note**.

## Menghapus permintaan

1. Di daftar **Purchase requests**, pilih menu **Actions** di akhir baris.
2. Pilih **Delete**, lalu konfirmasi dengan **Delete purchase request**.

> **Penting:** Permintaan pembelian yang sudah dihapus tidak dapat dipulihkan.

Anda dapat menghapus permintaan milik Anda sendiri selama statusnya **Draft** atau **Pending**. Pengguna yang dapat menyetujui dapat menghapus permintaan mana pun.

## Penomoran

Setiap permintaan mendapat nomor urut sendiri saat dibuat, ditampilkan dengan tanda pagar di kolom **Number**, misalnya #10090. Nomor yang sama muncul pada pembelian di kolom **From request**, sehingga Anda dapat menelusuri pembelian kembali ke permintaannya.

## Siapa yang dapat melakukan ini

Akses diatur per peran di **HR**, pada **Settings**, lalu **Roles & permissions**, di baris **Purchasing**.

- **Create requests**: membuat, menyimpan, mengedit, dan mengirim permintaan, serta menghapus permintaan milik sendiri.
- **Approve / reject**: mengubah jumlah, menentukan supplier, menyetujui atau menolak item, serta mengedit atau menghapus permintaan mana pun.
- **Record purchases**: mengubah item yang disetujui menjadi pembelian.

Lihat [Pengguna dan peran](/help-center/users-and-roles) untuk mengubah apa yang dapat dilakukan sebuah peran.
