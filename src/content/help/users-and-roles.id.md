---
title: Pengguna dan role
description: Buat role, tentukan apa yang bisa dilihat, ditambah, diubah, dan dihapus tiap role, tambahkan pengguna, reset password, dan cabut akses.
---
# Pengguna dan role

## Apa itu pengguna dan role

Pengguna adalah siapa pun yang bisa masuk ke Superp. Role menentukan apa yang bisa dibuka dan dilakukan pengguna. Anda memberi setiap pengguna satu role, lalu mencentang izin role tersebut modul demi modul. Setiap crew juga pengguna, tetapi pengguna tidak harus crew: akuntan atau mitra bisnis bisa memiliki login tanpa muncul di jadwal atau payroll.

### Yang bisa Anda lakukan

- Membuat role seperti "Manager" dan "Cashier" lalu mengatur izinnya.
- Menentukan role mana yang bisa masuk ke back office.
- Menambahkan pengguna yang bukan crew.
- Mengubah role pengguna, mereset password, atau mencabut aksesnya.
- Melihat pratinjau aplikasi sebagai role lain.

## Pemilik akun dan role default

Orang yang membuat akun adalah **Account owner**, ditandai dengan badge di daftar pengguna. Role pemilik tidak bisa diubah, dan aksesnya tidak bisa dicabut.

Dua role bertanda **Default**. Keduanya tidak bisa diubah namanya atau dihapus:

- **Super admin** selalu memiliki semua izin, dan izinnya tidak bisa diubah. Hanya Super admin yang bisa melihat informasi biaya seperti biaya bahan dan COGS resep.
- **Crew** adalah role awal setiap login crew baru.

## Membuat role

1. Di rail paling kiri, pilih **HR**.
2. Di menu kiri, pilih **Settings**, lalu **Roles & permissions**.
3. Pilih **New role**.
4. Isi **Role name** (wajib), misalnya "Manager". Nama bisa berisi hingga 40 karakter.
5. Pilih **Save**. Halaman role baru terbuka.

![Halaman Roles & permissions yang memuat role beserta akses back office, jumlah pengguna, dan jumlah izin](/help-media/users-and-roles-01-roles-list.png)

## Mengatur akses back office dan izin

Di halaman role, setiap perubahan tersimpan begitu Anda membuatnya. Tidak ada tombol simpan.

1. Aktifkan **Back office** jika pengguna dengan role ini boleh masuk ke back office. Biarkan nonaktif untuk role yang hanya memakai aplikasi crew. Setiap crew selalu bisa memakai aplikasi crew.
2. Di bawah **Permissions**, cari modulnya. Modul dikelompokkan di bawah **Orders**, **Store**, dan **HR**.
3. Centang apa yang boleh dilakukan role: **View**, **Add**, **Edit**, atau **Delete**.
4. Centang izin tambahan di kolom **Other**, misalnya **Approve / reject** untuk Purchasing atau **View compensation (salary)** untuk Employees.

![Halaman role dengan toggle Back office dan tabel izin berkolom View, Add, Edit, Delete, dan Other](/help-media/users-and-roles-02-permission-grid.png)

Cara kerja tabel izin:

- Mencentang **Edit** atau **Delete** juga mencentang **View**, dan **View** terkunci selama keduanya aktif. Hal yang sama berlaku untuk izin tambahan yang bekerja pada data yang sudah ada, seperti **Cancel**, **Approve / reject**, dan **Grant / revoke login**.
- **Add** tidak mencakup **View**. Role yang hanya memiliki **Add** bisa mencatat entri baru tetapi melihat "You don't have permission to view the data" sebagai pengganti daftar.
- Bagian **Permissions** hanya tampil selama **Back office** aktif. Centang tetap tersimpan jika Anda menonaktifkan lalu mengaktifkannya lagi.

Item menu yang tidak diizinkan untuk suatu role disembunyikan dari penggunanya.

Untuk mengubah nama role, ubah **Role name** di halamannya lalu tekan Enter atau klik di luar kolom.

## Membatasi role ke station resep

Pada baris **Recipes**, kolom **Other** memiliki satu kotak centang per station, misalnya "Limit to Bar recipes". Ini adalah filter:

- Tanpa batasan yang dicentang, role melihat semua resep.
- Dengan satu atau lebih yang dicentang, role hanya melihat resep dari station tersebut, ditambah resep yang tidak memiliki station.

Station diatur di aplikasi Store. Lihat [Kategori, satuan, dan station](/help-center/categories-units-stations).

## Menambahkan pengguna yang bukan crew

1. Di rail paling kiri, pilih **HR**.
2. Di menu kiri, pilih **Settings**, lalu **Users**.
3. Pilih **New user**.
4. Isi **Name** (wajib) dan **Email** (wajib), misalnya akuntan Ayu Lestari.
5. Pilih **Role** (wajib). Hanya role dengan akses back office yang tercantum.
6. Pilih **Save**.

Dialog menampilkan password pertama di bawah kolom **Email**. Sampaikan kepada pengguna. Mereka diminta membuat password sendiri saat pertama kali masuk.

> **Tips:** Jangan menambahkan crew di sini. Crew mendapatkan login saat Anda menambahkannya di [Crew](/help-center/crew).

## Mengubah role pengguna

1. Di halaman **Users**, cari penggunanya. Gunakan filter **Role** dan **Crew** atau kolom pencarian jika daftarnya panjang.
2. Di kolom **Role**, pilih role yang baru.

Perubahan langsung tersimpan.

![Halaman Users dengan pilihan role dan menu aksi pada baris pengguna](/help-media/users-and-roles-03-users.png)

## Mereset password

1. Di halaman **Users**, buka menu aksi pada baris pengguna lalu pilih **Reset password**.
2. Biarkan **Require password change on login** aktif agar pengguna harus membuat password sendiri saat masuk berikutnya. Nonaktifkan agar mereka tetap memakai password hasil reset.
3. Pilih **Reset password**.
4. Catat password yang ditampilkan, bagikan kepada pengguna, lalu pilih **Done**.

Password pemilik akun tidak bisa direset dari halaman ini.

## Mencabut akses

1. Di halaman **Users**, buka menu aksi pada baris pengguna lalu pilih **Revoke access**.
2. Pilih **Revoke access** sekali lagi untuk mengonfirmasi.

Pengguna tidak bisa lagi masuk ke back office maupun aplikasi crew. Namanya tetap ada pada data yang pernah dikerjakannya, dan data crew tetap disimpan. Anda tidak bisa mencabut akses Anda sendiri. Untuk mengembalikan akses pengguna yang bukan crew, tambahkan lagi dengan email yang sama.

## Melihat pratinjau aplikasi sebagai role lain

Super admin bisa memeriksa apa yang dilihat suatu role tanpa keluar dari akun.

1. Pilih nama Anda di header untuk membuka menu akun.
2. Pilih **View as**, lalu rolenya, misalnya "Cashier".
3. Jelajahi aplikasi. Banner bertuliskan "Previewing as Cashier" muncul.
4. Pilih **Exit preview** di banner untuk kembali ke tampilan Anda sendiri.

## Menghapus role

1. Di halaman **Roles & permissions**, buka menu aksi pada baris role.
2. Pilih **Delete**, lalu konfirmasi.

**Delete** hanya muncul untuk role buatan Anda yang tidak dipegang pengguna mana pun. Pindahkan dulu penggunanya ke role lain.

## Siapa yang bisa melakukan ini

Halaman **Users** dan **Roles & permissions** memerlukan izin **Manage roles**, yang ada di baris **Settings** pada grup **HR**. Tanpa izin itu, kedua halaman menampilkan "No access". Anda tidak bisa menonaktifkan akses back office untuk role Anda sendiri. **View as** hanya tersedia untuk Super admin.
