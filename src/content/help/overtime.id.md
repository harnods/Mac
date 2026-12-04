---
title: Overtime
description: Tinjau dan setujui lembur yang dicatat crew di aplikasi crew, tambah lembur secara manual, dan atur tarif lembur per jam untuk tiap kelompok crew.
---
# Overtime

## Apa itu Overtime

Overtime adalah pekerjaan di luar shift terjadwal seorang crew. Crew melakukan clock in dan clock out lembur dari aplikasi crew sambil mengisi alasan. Setiap sesi lembur masuk ke back office sebagai permintaan yang Anda setujui atau tolak. Pengaturan overtime menentukan berapa bayaran tiap jam lembur dan untuk siapa.

### Yang bisa Anda lakukan

- Melihat semua permintaan lembur dan memfilternya berdasarkan status atau crew.
- Menyetujui atau menolak permintaan, atau mengembalikannya ke pending.
- Menambah atau mengoreksi lembur secara manual.
- Mengatur tarif lembur per jam berdasarkan department, job position, job level, atau employment type.
- Mengubah tarif mulai tanggal efektif tertentu dan menyimpan riwayatnya.

## Cara crew mencatat lembur

Crew mencatat lembur sendiri di aplikasi crew:

1. Pada tab **Attendance** di aplikasi crew, mereka memilih **Overtime**, mengetik alasan, lalu memilih **Clock in overtime**.
2. Setelah selesai, mereka mengetik alasan lagi lalu memilih **Clock out overtime**.

Sesi tersebut muncul di **HR**, **Overtime** dengan status **Pending**. Crew tidak bisa memulai lembur selama jam shift terjadwal kecuali clock out dari shift lebih dulu.

> **Penting:** Pilihan overtime hanya muncul di aplikasi crew untuk crew yang job level-nya punya pengaturan overtime. Buat pengaturannya lebih dulu, lihat "Membuat pengaturan overtime" di bawah.

Lihat [Aplikasi crew](/help-center/crew-app) untuk sisi crew.

## Meninjau permintaan lembur

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Overtime**.
3. Gunakan filter **Status** (**Pending**, **Approved**, **Rejected**), filter **Crew**, atau **Search overtime** untuk mempersempit daftar.
4. Baca barisnya: **Date**, **Clock in**, **Clock out**, **Break**, **Duration**, dan **Reason**. Alasan menampilkan apa yang diketik crew saat clock in ("In:") dan saat clock out ("Out:").
5. Pada baris pending, pilih **Approve** atau **Reject**.

![Daftar Overtime dengan satu permintaan pending yang menampilkan tombol Approve dan Reject](/help-media/overtime-01-requests.png)

Keputusan bersifat final. Hanya permintaan yang masih pending yang bisa diedit atau dihapus. Jika lembur yang sudah disetujui batal, buka menu aksi di ujung baris lalu pilih **Cancel overtime**: jamnya tidak dibayar dan permintaannya tetap tercatat sebagai Cancelled. Permintaan yang ditolak atau dibatalkan tidak bisa diubah; crew mengajukan permintaan baru.

Hanya lembur yang disetujui yang dihitung sebagai jam lembur di [laporan absensi](/help-center/attendance).

## Menambah lembur secara manual

1. Buka **HR**, **Overtime**.
2. Pilih **New overtime**.
3. Pilih **Crew** dan **Date**. Keduanya wajib diisi.
4. Pilih **Status**: **Pending**, **Approved**, atau **Rejected**.
5. Isi **Clock in**, **Clock out**, dan **Break (min)**.
6. Isi **Reason (clock in)** dan **Reason (clock out)**.
7. Pilih **Save**.

![Dialog New overtime dengan kolom Crew, Date, Status, Clock in, Clock out, dan alasan](/help-media/overtime-02-new-overtime.png)

## Mengedit atau menghapus permintaan lembur

1. Buka **HR**, **Overtime**.
2. Buka menu aksi di ujung baris.
3. Pilih **Edit**, ubah kolomnya, lalu pilih **Save changes**. Atau pilih **Delete**, lalu **Delete overtime request**.

## Membuat pengaturan overtime

Pengaturan overtime adalah tarif per jam beserta kelompok crew yang mendapatkannya.

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Settings**, lalu **Overtime**.
3. Pilih **New overtime**.
4. Isi **Name**, misalnya "Lembur Barista". Kolom ini wajib diisi.
5. Di bagian **Applies to**, pilih siapa yang mendapat tarif ini. Ada empat daftar: department, job position, job level, dan employment type. Biarkan sebuah daftar pada pilihan "All", misalnya **All departments**, untuk melewati kriteria tersebut.
6. Isi **Amount per hour**, misalnya Rp25.000.
7. Biarkan **Cap overtime hours counted** menyala untuk membatasi jam yang dibayar per hari, lalu isi **Max overtime** dalam jam per hari. Nilai bawaannya 4.5. Matikan untuk menghitung semua jam lembur.
8. Pilih **Effective date**. Kolom ini wajib diisi.
9. Pilih **Save**.

![Panel New overtime compensation dengan Name, Applies to, Amount per hour, Max overtime, dan Effective date](/help-media/overtime-03-new-setting.png)

Crew yang cocok dengan semua kriteria sebuah pengaturan mendapat tarifnya. Jika beberapa pengaturan cocok untuk orang yang sama, yang berlaku adalah pengaturan dengan kriteria terbanyak. Pengaturan dengan keempat daftar pada "All" berlaku untuk semua crew.

> **Tips:** Jika ada crew yang tidak cocok dengan pengaturan mana pun, halaman **Overtime settings** menampilkan peringatan berisi nama mereka. Mereka tidak mendapat bayaran lembur sampai Anda menambah pengaturan yang mencakup mereka.

## Mengubah tarif mulai tanggal baru

1. Buka **HR**, **Settings**, **Overtime**. Tabel menampilkan **Applies to**, jumlah **Crew** yang tercakup, **Amount**, dan **Max overtime** tiap pengaturan.
2. Pilih baris pengaturan untuk membukanya.
3. Pilih **Actions**, lalu **Edit**.
4. Ubah **Amount per hour** atau **Max overtime**, lalu pilih **Effective date** yang baru.
5. Pilih **Save changes**.

Tanggal efektif baru menambah entri baru pada riwayat pengaturan, sehingga tarif lama tetap berlaku untuk tanggal sebelumnya. Buka tab **Changelog** pada pengaturan untuk melihat setiap tarif beserta tanggalnya dan mana yang **Active**.

![Sebuah pengaturan overtime dengan tab Overtime compensation details dan Changelog](/help-media/overtime-04-setting-detail.png)

## Menghapus pengaturan overtime

1. Buka **HR**, **Settings**, **Overtime**.
2. Buka menu aksi di ujung baris lalu pilih **Delete**.
3. Pilih **Delete overtime** untuk mengonfirmasi.

Tindakan ini menghapus pengaturan beserta riwayatnya dan tidak bisa dibatalkan. Pengaturan yang sudah dipakai dalam payroll run tidak bisa dihapus, sehingga **Delete** tidak ditawarkan untuk pengaturan tersebut.

## Siapa yang bisa melakukan ini

Akses ditentukan oleh izin **Employees** pada role Anda, yang diatur di **HR**, **Settings**, **Roles & permissions**.

- **View** memungkinkan Anda melihat permintaan lembur dan pengaturan overtime.
- **Add** memungkinkan Anda menambah lembur secara manual dan membuat pengaturan overtime.
- **Edit** memungkinkan Anda menyetujui, menolak, mengembalikan ke pending, dan mengedit permintaan, serta mengedit pengaturan overtime.
- **Delete** memungkinkan Anda menghapus permintaan dan pengaturan overtime.

Untuk cara lembur dibayarkan, lihat [Payroll](/help-center/payroll).
