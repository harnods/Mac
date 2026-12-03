---
title: Payroll
description: Atur periode gaji dan komponen payroll, jalankan payroll per periode, periksa slip gaji, tambahkan komponen satu kali, lalu konfirmasi.
---
# Payroll

## Apa itu payroll

Payroll menghitung gaji bersih setiap crew untuk satu periode gaji. Perhitungannya menggabungkan gaji pokok dan komponen payroll di profil crew dengan kehadiran dan lembur yang disetujui pada periode tersebut. Anda menjalankannya sebagai pratinjau terlebih dahulu, memeriksa angkanya, lalu mengonfirmasi. Slip gaji yang sudah dikonfirmasi muncul di profil setiap crew dan di aplikasi crew.

### Yang bisa Anda lakukan

- Mengatur periode gaji (cutoff) dan tanggal gajian, lengkap dengan riwayat perubahannya.
- Membuat komponen payroll: pendapatan seperti "Meal allowance" dan potongan seperti "Late penalty".
- Menetapkan gaji pokok dan komponen untuk setiap crew.
- Menjalankan pratinjau payroll, menambahkan komponen satu kali, lalu mengonfirmasi dan mengirim slip gaji.
- Mengunduh slip gaji sebagai PDF.

## Mengatur periode gaji dan tanggal gajian

1. Di rail paling kiri, pilih **HR**.
2. Di menu kiri, pilih **Settings**, lalu **Payroll**.
3. Pilih **Edit**. Panel **Edit payroll settings** terbuka.
4. Isi **Effective date** (wajib). Gunakan tanggal yang sama untuk memperbarui pengaturan saat ini, atau pilih tanggal baru untuk menambahkan entri baru ke riwayat.
5. Pilih **Cutoff start day**, dari tanggal 1 sampai 28. Periode selalu berakhir sehari sebelum periode berikutnya dimulai. Contohnya, tanggal mulai 21 menghasilkan periode dari tanggal 21 sampai tanggal 20 bulan berikutnya.
6. Pilih **Payday**. Jika jumlah hari dalam suatu bulan lebih sedikit, tanggal gajian jatuh pada hari terakhir bulan itu.
7. Aktifkan **Deduct absence from basic salary** jika hari kerja tanpa kehadiran harus mengurangi gaji pokok. Rumusnya ditampilkan di bawah toggle: Basic salary ÷ Working days in the period × Absent days.
8. Pilih **Save changes**.

![Panel Edit payroll settings dengan effective date, cutoff start day, payday, dan toggle absence](/help-media/payroll-01-settings-panel.png)

Tab **Payroll settings details** menampilkan pengaturan yang berlaku hari ini. Tab **Changelog** memuat setiap versi beserta rentang tanggalnya dan status **Active** atau **Inactive**.

## Membuat komponen payroll

1. Di rail paling kiri, pilih **HR**.
2. Di menu kiri, pilih **Settings**, lalu **Payroll components**.
3. Pilih **New payroll component**.
4. Isi **Name** (wajib), misalnya "Meal allowance".
5. Pilih **Type**: **Earning** atau **Deduction**.
6. Isi **Effective date** (wajib).
7. Pilih **Formula**:
   - **No formula (fixed amount)**: nominalnya diatur per crew, di profil crew.
   - Dasar formula seperti **Late days**, **Absent days**, **Present days**, **Working days**, **Missing clock-in days**, **Missing clock-out days**, **Incomplete days (missing in/out)**, atau **Overtime hours**. Lalu isi **Amount per unit** (wajib). Contohnya, potongan "Late penalty" dengan **Late days** dan Rp30.000 memotong Rp30.000 untuk setiap hari terlambat.
8. Pilih **Save**.

![Panel New payroll component dengan formula Late days dan amount per unit](/help-media/payroll-02-new-component.png)

Untuk mengubah komponen, buka menu aksi pada barisnya lalu pilih **Edit**. Menyimpan dengan **Effective date** baru menambahkan entri baru ke **Changelog** komponen tersebut. Untuk menghapusnya, pilih **Delete**, lalu **Delete component**. Komponen bertanda **Default** tidak bisa dihapus.

## Mengatur gaji dan komponen crew

1. Di rail paling kiri, pilih **HR**, lalu **Crew**.
2. Buka crew, misalnya Rina Kartika, lalu pilih **Actions** dan **Edit**.
3. Di bagian **Compensation**, isi **Basic salary**. Gaji dihitung per bulan. Untuk crew part-time, kolom **Salary basis** memungkinkan Anda memilih **per day** atau **per month**.
4. Di bawah **Payroll components**, pilih **Add component**.
5. Pilih **Component**. Untuk komponen bernominal tetap, isi **Amount** dan pilih **Rate**: **per day**, **per week**, atau **per month**.
6. Untuk rate **per day**, centang **Per attendance** agar hanya dibayar untuk hari saat crew melakukan clock in. Jika tidak dicentang, komponen dibayar untuk setiap hari kerja dalam periode.
7. Simpan profil.

Komponen berformula menampilkan "Auto calculated": nominalnya dihitung saat payroll dijalankan. Lihat [Crew](/help-center/crew) untuk bagian profil lainnya.

## Menjalankan payroll untuk satu periode

1. Di rail paling kiri, pilih **HR**.
2. Di menu kiri, pilih **Payroll**.
3. Pilih bulan di kiri atas. Tanggal periodenya ditampilkan di sebelahnya.
4. Pilih baris crew untuk membukanya dan periksa **Earning components** serta **Deduction components**.
5. Pilih **Run payroll**. Banner **Preview** muncul dan tabel terisi angka.

![Halaman Payroll dalam mode pratinjau, dengan tombol Re-run preview dan Confirm payroll](/help-media/payroll-03-run-preview.png)

Cara angka dihitung:

- **Basic salary**: nominal bulanan, dihitung prorata jika crew bergabung atau keluar di tengah periode. Gaji per hari dikalikan jumlah hari hadir.
- **Overtime**: pengajuan lembur yang disetujui dalam periode. Lihat [Lembur](/help-center/overtime).
- Komponen **per day**: rate dikali hari kerja, atau dikali hari hadir jika **Per attendance** dicentang. Komponen **per week**: rate dikali jumlah minggu dalam periode.
- **Absence deduction**: hanya jika toggle di payroll settings aktif.

Crew part-time hanya muncul di daftar jika hadir pada periode tersebut.

## Memeriksa slip gaji dan rinciannya

1. Di halaman **Payroll**, baca setiap baris: **Present**, **Absent**, **Earnings**, **Deductions**, dan **Take home pay**.
2. Pilih baris untuk melihat setiap rincian beserta perhitungannya, misalnya "3 late day(s) × Rp30.000".
3. Periksa **Total take home pay** di bagian bawah tabel.

![Baris crew yang dibuka, menampilkan komponen pendapatan dan potongan beserta nominalnya](/help-media/payroll-04-payslip-lines.png)

> **Tips:** Jika kehadiran atau lembur dikoreksi setelah pratinjau, pilih **Re-run preview** untuk menghitung ulang.

## Menambahkan komponen satu kali

Gunakan ini untuk bonus atau potongan sekali saja yang hanya berlaku pada periode ini.

1. Di halaman **Payroll**, pilih baris crew untuk membukanya.
2. Di bawah **Earning components** atau **Deduction components**, pilih **Add component**.
3. Pilih **Component** (wajib) dan isi **Amount** (wajib). Komponen berformula tidak memerlukan nominal.
4. Pilih **Add**. Barisnya diberi label "one-time".
5. Pilih **Re-run preview** agar total ikut menghitungnya.

Untuk menghapus komponen satu kali, pilih ikon tempat sampah di samping namanya, lalu jalankan ulang pratinjau.

## Mengonfirmasi payroll dan mengirim slip gaji

1. Pilih **Confirm payroll**.
2. Di dialog, pilih **Confirm payroll** sekali lagi.
3. Pilih **Send payslips**. Banner kemudian menampilkan tanggal slip gaji dikirim.

> **Penting:** Konfirmasi mengunci periode. Setelah itu payroll tidak bisa dijalankan ulang, jadi tambahkan komponen satu kali dan perbaiki kehadiran sebelum mengonfirmasi.

## Melihat slip gaji crew

Di back office, buka crew lalu pilih tab **Payroll**. Pilih periode, periksa tabel **Earnings** dan **Deductions**, lalu pilih **Download PDF** untuk menyimpan slip gaji.

![Tab Payroll di profil crew dengan take home pay dan tombol Download PDF](/help-media/payroll-05-crew-payslip.png)

Crew melihat slip gajinya sendiri di aplikasi crew, pada tab **Payslip**. Setiap slip menampilkan periode, tanggal dibayar, nominal take home, dan setiap rinciannya. Hanya payroll yang sudah dikonfirmasi yang ditampilkan di sana. Lihat [Aplikasi crew](/help-center/crew-app).

## Siapa yang bisa melakukan ini

Payroll menggunakan izin **Employees** pada role:

- **View**: membuka Payroll, Payroll settings, dan Payroll components.
- **Add**: menjalankan payroll dan membuat komponen payroll.
- **Edit**: mengonfirmasi payroll, mengirim slip gaji, menambah atau menghapus komponen satu kali, mengubah payroll settings dan komponen.
- **Delete**: menghapus komponen payroll.
- **View compensation (salary)**: melihat gaji dan tab **Payroll** di profil crew.

Pemilik akun dan role Super admin bisa melakukan semuanya. Lihat [Pengguna dan role](/help-center/users-and-roles).
