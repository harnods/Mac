---
title: Laporan HR
description: Baca laporan Turnover dan Attendance, saring berdasarkan tahun, bulan, atau departemen, dan ekspor angka kehadiran.
---
# Laporan HR

## Apa itu laporan HR

HR memiliki dua laporan. Laporan Turnover menunjukkan berapa crew yang bergabung dan keluar dalam setahun serta perubahan jumlah crew dari bulan ke bulan. Laporan Attendance merangkum kehadiran setiap crew untuk satu periode gaji: hari hadir, ketidakhadiran, keterlambatan, jam kerja, dan lembur. Keduanya hanya untuk dibaca dan disusun dari data crew, jadwal, dan kehadiran Anda.

### Yang bisa Anda lakukan

- Melihat tingkat turnover untuk tahun mana pun yang memiliki data crew.
- Melihat siapa yang keluar dalam setahun dan berapa lama mereka bekerja.
- Membandingkan kehadiran antar crew untuk satu periode gaji.
- Menyaring laporan kehadiran berdasarkan departemen atau nama crew.
- Mengekspor laporan kehadiran ke file spreadsheet.

## Membuka laporan Turnover

1. Di rail paling kiri, pilih **HR**.
2. Di menu kiri, pilih **Reports**, lalu **Turnover**.
3. Pilih tahun di kiri atas. Daftarnya memuat setiap tahun saat ada crew yang bergabung atau keluar, ditambah tahun berjalan.

![Laporan Turnover dengan filter tahun, empat angka ringkasan, dan rincian bulanan](/help-media/hr-reports-01-turnover.png)

## Membaca laporan Turnover

Empat angka di bagian atas:

- **Active crew**: crew yang aktif per hari ini.
- **Joined**: crew yang tanggal bergabungnya jatuh pada tahun yang dipilih.
- **Left**: crew yang hari terakhirnya jatuh pada tahun yang dipilih.
- **Turnover rate**: crew yang keluar, dibagi rata-rata jumlah crew pada tahun itu.

**Monthly breakdown** menampilkan grafik garis, **Headcount at month end**, dan tabel dengan satu baris per bulan:

- **Start** dan **End**: jumlah crew pada hari pertama dan hari terakhir bulan itu.
- **Joined** dan **Left**: crew yang bergabung atau keluar selama bulan itu.
- **Turnover**: crew yang keluar, dibagi rata-rata **Start** dan **End**.

Untuk tahun berjalan, tabel berhenti di bulan ini.

**Leavers** memuat semua orang yang keluar pada tahun yang dipilih beserta **Department**, **Join date**, **Last day**, dan **Tenure**. Arahkan kursor ke nama untuk melihat foto, job position, departemen, dan nomor telepon crew.

> **Tips:** Laporan ini bergantung pada tanggal bergabung dan hari terakhir. Catat pengunduran diri di profil crew agar crew yang keluar dihitung pada bulan yang benar. Lihat [Crew](/help-center/crew).

## Membuka laporan Attendance

1. Di rail paling kiri, pilih **HR**.
2. Di menu kiri, pilih **Reports**, lalu **Attendance**.
3. Pilih bulan di kiri atas. Anda bisa mundur hingga 14 bulan.

Laporan ini mencakup satu periode gaji, bukan satu bulan kalender. Tanggal pastinya ditampilkan setelah **Period**, dan mengikuti cutoff di payroll settings Anda. Contohnya, dengan cutoff start day tanggal 21, "Dec 2026" mencakup 21 November sampai 20 Desember. Lihat [Payroll](/help-center/payroll).

![Laporan Attendance dengan filter bulan dan departemen, angka ringkasan, dan tabel crew](/help-media/hr-reports-02-attendance.png)

## Membaca laporan Attendance

Dua angka di bagian atas berlaku untuk crew yang sedang ditampilkan:

- **Crew in report**: jumlah crew yang tercantum.
- **Attendance rate**: hari dengan clock in dibagi hari kerja terjadwal.

Setiap baris adalah satu crew. Arahkan kursor ke ikon kecil di samping judul kolom untuk melihat apa yang dihitungnya.

- **Present**: hari dengan clock in, dibandingkan hari kerja terjadwal.
- **Day off**: hari libur terjadwal dalam periode.
- **No schedule**: hari crew part-time tanpa shift terjadwal. Hari ini tidak dihitung sebagai absen.
- **Absent**: hari yang sudah lewat tanpa clock in maupun clock out, di luar hari libur.
- **No clock-in**: hari saat crew melakukan clock out tetapi tidak pernah clock in.
- **No clock-out**: hari saat crew melakukan clock in tetapi tidak pernah clock out.
- **Late**: hari dengan clock in setelah shift dimulai, melewati toleransi keterlambatan.
- **Early leave**: hari dengan clock out sebelum shift berakhir, melewati toleransi.
- **Worked (h)**: total jam kerja, tidak termasuk istirahat.
- **Overtime (h)**: jam lembur yang disetujui dalam periode.
- **Rate**: hari hadir dibagi hari kerja terjadwal.

Hari ini dan hari mendatang tidak pernah dihitung sebagai absen. Crew yang bergabung atau keluar di tengah periode hanya dihitung untuk hari saat mereka masih bersama Anda.

Toleransi terlambat dan pulang lebih awal berasal dari pengaturan kehadiran Anda. Lihat [Kehadiran](/help-center/attendance). Hari kerja berasal dari jadwal. Lihat [Jadwal](/help-center/schedule).

## Menyaring laporan Attendance

1. Pilih **Department** lalu pilih salah satu, misalnya "Bar". Kosongkan untuk melihat semua crew lagi.
2. Ketik nama di kolom pencarian, misalnya "Rina", untuk mempersempit daftar ke crew yang cocok.

**Crew in report** dan **Attendance rate** ikut berubah sesuai filter.

![Laporan Attendance yang disaring ke satu departemen, dengan tombol Export di paling kanan](/help-media/hr-reports-03-attendance-filter.png)

## Mengekspor laporan Attendance

1. Atur bulan dan filter yang Anda inginkan.
2. Pilih ikon **Export** di paling kanan filter bar.

File CSV terunduh dengan nama sesuai periode, misalnya "attendance-report-2026-12.csv". Isinya adalah crew yang sedang ditampilkan, dengan semua kolom di tabel ditambah **Working days**. Buka di aplikasi spreadsheet apa pun.

## Siapa yang bisa melakukan ini

Kedua laporan berada di aplikasi HR, jadi role Anda perlu akses ke HR: **View** atau **Add** di bawah **Employees**. Laporan Attendance juga memerlukan **View** di bawah **Employees**. Tanpa izin itu Anda melihat pesan "No access". Pemilik akun dan role Super admin bisa membuka keduanya.

Lihat [Pengguna dan role](/help-center/users-and-roles) untuk mengubah apa yang bisa dilihat suatu role.
