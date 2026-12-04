---
title: Schedule
description: Buat shift, susun jadwal shift mingguan yang berulang sejak tanggal efektif, dan ubah satu hari tertentu saat rencana berubah.
---
# Schedule

## Apa itu Schedule

Schedule menampilkan siapa bekerja di shift mana pada setiap hari. Anda tidak mengisinya hari demi hari. Anda membuat shift sekali, menyusun jadwal shift mingguan (pola) untuk crew, lalu Superp mengulang minggu tersebut sejak tanggal efektifnya sampai pola berikutnya dimulai. Jika ada satu hari yang perlu berbeda, Anda cukup mengubah hari itu saja.

### Yang bisa Anda lakukan

- Membuat shift dengan jam mulai, jam selesai, dan istirahat.
- Menyusun jadwal shift mingguan untuk semua crew dan memilih tanggal mulainya.
- Melihat jadwal seluruh tim per minggu.
- Mengubah shift satu orang pada satu hari.
- Memeriksa siapa mengubah apa di changelog.

## Membuat shift

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Settings**, lalu **Shifts**.
3. Pilih **New shift**.
4. Isi **Shift name**, **Start time**, dan **End time**. Ketiganya wajib diisi. Contoh: Morning, 07:00, 15:00.
5. Isi **Break (minutes)**. Istirahat bisa diambil kapan saja selama jam shift.
6. Pilih **Save**.

Ulangi untuk setiap shift, misalnya Evening 14:00-22:00.

![Halaman Shifts dengan shift bawaan serta shift Morning dan Evening](/help-media/schedule-01-shifts.png)

Tiga shift sudah tersedia di Superp dan berlabel **Default**: **Day off**, **Unpaid**, dan **No schedule**. Ketiganya tidak punya jam dan tidak bisa diedit atau dihapus.

## Mengedit, menonaktifkan, atau menghapus shift

1. Buka **HR**, **Settings**, **Shifts**.
2. Buka menu aksi di ujung baris shift tersebut.
3. Pilih salah satu:
   - **Edit** untuk mengubah nama, jam, atau istirahat, lalu **Save changes**.
   - **Mark as inactive**, lalu **Mark inactive**. Crew tidak lagi melihat shift ini saat clock in. Absensi yang sudah memakai shift ini tidak berubah. Gunakan **Mark as active** untuk mengaktifkannya kembali.
   - **Delete**, lalu **Delete shift**. Shift yang dihapus tidak bisa dipulihkan.

Gunakan filter **Status** dan kolom pencarian untuk menemukan shift dengan cepat.

## Menyusun jadwal shift mingguan

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Settings**, lalu **Schedule patterns**.
3. Pilih **New shift schedule**.
4. Pilih **Effective date**. Kolom ini wajib diisi dan merupakan hari pertama pola berlaku.
5. Isi **Name**, misalnya "Roster Desember".
6. Pada grid, setiap baris adalah satu crew dan setiap kolom adalah hari dari **Mon** sampai **Sun**. Pilih sebuah sel lalu pilih shift. Pilih **Day off** untuk hari saat seseorang tidak bekerja.
7. Pilih **Save**.

![Menyusun jadwal shift mingguan: memilih shift untuk Rina Kartika dan Budi Santoso dari Senin sampai Minggu lalu menyimpan](/help-media/schedule-02-build-pattern.gif)

Minggu yang Anda susun berulang setiap minggu sejak tanggal efektif sampai jadwal shift berikutnya dimulai. Hanya crew aktif yang muncul di grid. Anda harus mengatur minimal satu shift sebelum bisa menyimpan.

> **Tips:** Ada shift yang belum dibuat saat menyusun? Pilih **New shift** di halaman yang sama. Shift baru langsung muncul di pilihan, dan isian grid Anda tetap tersimpan.

## Mengubah jadwal shift

1. Buka **HR**, **Settings**, **Schedule patterns**. Pola yang berlaku hari ini berlabel **Active**.
2. Pilih tanggal efektif pola tersebut, atau buka menu aksi di ujung baris lalu pilih **Edit**.
3. Ubah shift di grid.
4. Pilih **Save changes**.
5. Pada **Apply these changes**, pilih sejak kapan perubahan berlaku:
   - **Whole schedule** menulis ulang pola ini sejak tanggal efektifnya.
   - **From a specific date onward** membiarkan hari-hari sebelumnya tetap sama dan memulai versi baru sejak tanggal **Apply from**.
6. Pilih **Apply**.

![Dialog Apply these changes dengan pilihan Whole schedule dan From a specific date onward](/help-media/schedule-03-apply-changes.png)

Untuk melihat apa saja yang diubah pada sebuah pola, buka menu aksi di barisnya lalu pilih **View changelog**.

Untuk menghapus pola, buka menu aksi di barisnya, pilih **Delete**, lalu **Delete schedule**. Shift yang dibuat dari pola tersebut ikut dihapus. Perubahan manual pada hari tertentu tetap dipertahankan.

## Melihat jadwal

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Schedule**.
3. Grid menampilkan minggu ini, Senin sampai Minggu. Gunakan panah di bagian atas untuk pindah ke minggu sebelumnya atau berikutnya, dan **This week** untuk kembali.

Setiap baris adalah satu crew beserta job position. Setiap kolom adalah satu hari, dan hari ini bertuliskan **Today**. Sel menampilkan nama shift, misalnya **Morning**, dengan jamnya di bawah, atau hanya nama untuk shift tanpa jam, misalnya **Day off**. Sel abu-abu adalah hari sebelum orang tersebut bergabung atau setelah berhenti bekerja.

![Grid Schedule untuk satu periode payroll dengan jam shift tiap crew per hari](/help-media/schedule-04-grid.png)

## Mengubah satu hari secara manual

1. Buka **HR**, **Schedule**.
2. Pilih sel untuk crew dan hari yang ingin diubah.
3. Pada **Change shift**, pilih **Shift** yang baru. Kosongkan kolom untuk menghapus shift.
4. Pilih **Save changes**.

Shift nonaktif tetap muncul di daftar ini dengan tanda **Inactive**, sehingga Anda bisa mengoreksi hari yang sudah lewat.

## Memeriksa changelog

1. Buka **HR**, **Schedule**.
2. Gulir ke bawah grid lalu buka **Changelog**.

Setiap perubahan manual mencantumkan **Schedule date**, **Crew**, **Change** (shift lama ke shift baru), **Changed by**, dan **Changed at**.

## Siapa yang bisa melakukan ini

Akses ditentukan oleh izin **Employees** pada role Anda, yang diatur di **HR**, **Settings**, **Roles & permissions**.

- **View** memungkinkan Anda melihat jadwal, shift, dan schedule patterns.
- **Add** memungkinkan Anda membuat shift dan jadwal shift.
- **Edit** memungkinkan Anda mengubah satu hari di jadwal, mengedit atau menonaktifkan shift, dan mengedit jadwal shift.
- **Delete** memungkinkan Anda menghapus shift dan jadwal shift.

Crew melihat jadwal mereka sendiri di [aplikasi crew](/help-center/crew-app). Jadwal juga menentukan shift yang dipakai crew saat clock in, lihat [Attendance](/help-center/attendance).
