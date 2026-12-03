---
title: Attendance
description: Lihat siapa yang clock in tiap hari, koreksi data absensi, atur aturan terlambat dan lokasi, serta baca laporan absensi.
---
# Attendance

## Apa itu Attendance

Attendance adalah catatan harian kapan setiap crew clock in dan clock out. Crew melakukan clock in sendiri dari aplikasi crew, sesuai shift yang dijadwalkan untuk mereka. Anda meninjau catatannya, memperbaiki kesalahan, dan menentukan aturannya: seberapa telat dihitung terlambat, dan dari mana crew boleh clock in.

### Yang bisa Anda lakukan

- Melihat setiap clock in, clock out, dan istirahat pada hari yang dipilih.
- Menambah catatan secara manual, atau mengoreksinya.
- Mengatur toleransi terlambat dan pulang lebih awal.
- Membatasi clock in hanya di wifi toko, lokasi toko, atau jam tertentu.
- Membaca laporan absensi per crew untuk satu periode payroll dan mengekspornya.

## Cara crew clock in dan clock out

Crew membuka aplikasi crew di ponsel lalu memilih **Clock in** di awal shift dan **Clock out** di akhir shift. Shift diambil dari [jadwal](/help-center/schedule), sehingga crew yang tidak punya shift kerja hari itu tidak bisa clock in untuk shift. Istirahat dicatat dengan **Start break** dan **End break**. Lihat [Aplikasi crew](/help-center/crew-app) untuk sisi crew.

Setiap catatan menampilkan **Source**: **Mobile** jika berasal dari ponsel, **Web** jika berasal dari komputer.

## Melihat absensi satu hari

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Attendance**.
3. Pilih bulan dari daftar, lalu pilih satu hari pada deretan hari. Hari ini bertuliskan **Today**.
4. Gunakan **Search crew** untuk mencari satu orang.
5. Pilih tombol pengaturan kolom untuk menampilkan atau menyembunyikan kolom, misalnya **Overtime clock in** atau **Location (IP / GPS)**.

![Halaman Attendance untuk satu hari dengan shift, clock in, clock out, durasi, dan status tiap crew](/help-media/attendance-01-day.png)

Kolom **Status** menampilkan:

- **Present**: clock in tepat waktu dan tidak pulang lebih awal.
- **Late**: clock in setelah shift dimulai, melewati toleransi terlambat.
- **Early leave**: clock out sebelum shift selesai, melewati toleransi clock out lebih awal.

Satu catatan bisa berstatus **Late** dan **Early leave** sekaligus. **Duration** adalah waktu kerja dikurangi istirahat, ditambah lembur pada hari itu.

## Menambah absensi secara manual

Gunakan ini saat seseorang lupa clock in atau tidak bisa memakai aplikasi crew.

1. Buka **HR**, **Attendance**.
2. Pilih **New attendance**.
3. Pilih **Crew**. Kolom ini wajib diisi.
4. Isi **Date**, **Shift**, **Clock in**, **Clock out**, **Break (minutes)**, dan **Note**.
5. Pilih **Save**.

![Dialog New attendance dengan kolom Crew, Date, Shift, Clock in, dan Clock out](/help-media/attendance-02-new-attendance.png)

Seorang crew hanya boleh punya satu catatan per tanggal untuk shift yang sama. Jika sudah ada, edit catatan tersebut.

## Mengoreksi atau menghapus catatan

1. Buka **HR**, **Attendance** lalu buka hari yang sesuai.
2. Buka menu aksi di ujung baris.
3. Pilih **Edit**, ubah jam, istirahat, shift, atau catatan, lalu pilih **Save changes**.

Untuk mengubah shift saja, arahkan kursor ke baris, pilih tombol pensil di samping nama shift (**Change shift**), pilih shift, lalu pilih **Save changes**.

Untuk menghapus catatan, buka menu aksi, pilih **Delete**, lalu **Delete attendance**. Absensi yang dihapus tidak bisa dipulihkan.

> **Tips:** Untuk meninjau satu orang selama satu periode payroll, buka orang tersebut di **Crew** lalu pilih tab **Attendance**. Tab ini menampilkan total seperti **Present**, **Late**, **Early leave**, dan **Incomplete**, beserta daftar setiap hari.

## Mengatur aturan absensi

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Settings**, lalu **Attendance**.
3. Pilih **Edit**.
4. Di bagian **General**, isi **Working days per week**.
5. Di bagian **Tolerance**, isi:
   - **Late tolerance** dalam menit, dan **Counted from**: **after shift start** atau **before shift start**. Dengan "after", clock in yang lebih lambat dari jumlah menit tersebut setelah shift dimulai ditandai Late. Dengan "before", crew harus clock in setidaknya sekian menit lebih awal.
   - **Early clock-out tolerance** dalam menit. Clock out yang lebih awal dari ini sebelum shift selesai ditandai Early leave.
6. Pilih **Save changes**.

![Halaman Attendance settings yang menampilkan toleransi terlambat, jaringan yang diizinkan, lokasi toko, dan rentang jam clock in](/help-media/attendance-03-settings.png)

## Membatasi tempat dan waktu crew boleh clock in

Aturan ini ada di panel **Edit attendance settings** yang sama, di bagian **Clock in/out via crew app** dan **Clock-in window**.

1. Buka **HR**, **Settings**, **Attendance** lalu pilih **Edit**.
2. Agar clock in dan clock out hanya bisa di wifi toko, centang **Allowed network** lalu isi **IP address or CIDR range**. Cara mendapatkannya: sambungkan ponsel atau laptop ke wifi toko, buka ifconfig.me, lalu salin IP yang muncul. Pisahkan beberapa IP dengan koma.
3. Agar clock in dan clock out hanya bisa di toko, centang **GPS location** lalu isi **Latitude**, **Longitude**, dan **Radius** dalam meter. Untuk mendapatkan koordinat, buka Google Maps di toko, tekan dan tahan posisi Anda, lalu salin angkanya, latitude lebih dulu.
4. Agar clock in hanya bisa pada jam tertentu, nyalakan **Limit clock-in time** lalu isi **From** dan **Until**. Kosongkan salah satunya jika sisi tersebut tidak dibatasi.
5. Pilih **Save changes**.

![Panel Edit attendance settings dengan Allowed network dan GPS location dicentang](/help-media/attendance-04-edit-settings.png)

> **Penting:** Gunakan IP toko yang persis, bukan rentang yang lebar. Dengan rentang lebar, crew yang memakai penyedia internet yang sama bisa clock in dari rumah. Saat **GPS location** aktif, crew harus mengizinkan akses lokasi di ponsel, jika tidak clock in akan ditolak.

Crew yang berada di luar jaringan yang diizinkan akan melihat peringatan di aplikasi crew dan tidak bisa clock in maupun clock out.

## Membaca laporan absensi

1. Pada rail di paling kiri, pilih **HR**.
2. Pada menu kiri, pilih **Reports**, lalu **Attendance**.
3. Pilih periode payroll dari daftar bulan. Filter dengan **Department** atau gunakan **Search crew**.
4. Baca total di bagian atas: **Crew in report** dan **Attendance rate** (jumlah hari clock in dibagi hari kerja terjadwal).
5. Pilih tombol **Export** untuk mengunduh tabel sebagai file CSV.

Untuk setiap crew, tabel menampilkan **Present** (dari hari kerja terjadwal), **Day off**, **No schedule**, **Absent**, **No clock-in**, **No clock-out**, **Late**, **Early leave**, **Worked (h)**, **Overtime (h)**, dan **Rate**. Arahkan kursor ke tanda info kecil pada judul kolom untuk melihat cara penghitungannya. Jam lembur hanya menghitung lembur yang sudah disetujui.

## Siapa yang bisa melakukan ini

Akses ditentukan oleh izin **Employees** pada role Anda, yang diatur di **HR**, **Settings**, **Roles & permissions**.

- **View** memungkinkan Anda melihat absensi, pengaturan, dan laporan.
- **Add** memungkinkan Anda menambah absensi secara manual.
- **Edit** memungkinkan Anda mengoreksi catatan, mengubah shift, dan mengedit pengaturan absensi.
- **Delete** memungkinkan Anda menghapus catatan.
