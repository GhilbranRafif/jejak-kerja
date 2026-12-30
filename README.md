# JejakKerja

Pekerja mencatat jam masuk dan pulang sendiri, lalu melihat berapa upah lembur yang seharusnya diterima, lengkap dengan dasar hukumnya. Slip gaji bisa dibandingkan dengan hitungan itu, dan catatannya bisa dijadikan laporan PDF yang keasliannya dapat diperiksa.

*JejakKerja is an offline-capable work-hour log for Indonesian workers. It calculates statutory overtime pay, compares it with payslips and produces verifiable PDF reports. Built with Laravel 13, React 19 and TypeScript.*

![Kartu kerja sebulan dengan jam lembur dan upahnya](docs/img/kartu.png)

## Yang bisa dilakukan

- Mencatat masuk dan pulang sekali tekan, juga saat tidak ada internet. Catatan terkirim sendiri setelah tersambung.
- Menghitung upah lembur hari kerja, hari istirahat, dan hari libur untuk pola 5 atau 6 hari kerja, beserta pasal yang dipakai.
- Memakai aturan yang berlaku pada tanggal kerjanya: PP 35/2021 sebelum 28 Oktober 2026, UU 27/2026 sesudahnya.
- Membaca angka dari foto slip gaji di perangkat sendiri, lalu membandingkannya dengan hitungan.
- Menghitung THR menurut Permenaker 6/2016.
- Melampirkan bukti perintah lembur dan membuat laporan PDF dengan kode QR verifikasi.

| Perbandingan slip gaji | Di HP |
| --- | --- |
| ![Selisih antara hitungan dan slip](docs/img/slip.png) | <img src="docs/img/hp.png" alt="Kartu kerja di layar HP" width="260"> |

## Bagian yang menarik secara teknis

- **Mesin hitung yang terpisah dari Laravel.** [`OvertimeCalculator`](backend/app/Domain/Labor/OvertimeCalculator.php) memakai rupiah bulat dan pecahan persis, dibulatkan sekali di akhir per hari.
- **Riwayat yang perubahannya terlihat.** Setiap catatan menjadi peristiwa baru yang menyimpan sidik SHA-256 peristiwa sebelumnya. Lihat [`HashChain`](backend/app/Domain/Ledger/HashChain.php).
- **Tetap jalan tanpa internet.** Peristiwa antre di IndexedDB dan dikirim berurutan. Jam perangkat dan jam server sama-sama disimpan, jadi catatan yang terlambat terkirim bisa dikenali.
- **Foto slip tidak diunggah.** Tesseract berjalan di browser.

Alasan dan batas setiap keputusan ada di [docs/rancangan.md](docs/rancangan.md).

## Batasan

Ini alat bantu catat dan hitung, bukan nasihat hukum. Rantai sidik membuktikan catatan tidak berubah setelah diterima server, bukan bahwa isinya benar. Upah minimum, pajak, dan perjanjian khusus perusahaan tidak dihitung.

## Menjalankan di komputer sendiri

Butuh PHP 8.3 ke atas, Composer, Node.js 22 ke atas, dan MySQL 8 atau MariaDB 11.

```sh
cd backend
cp .env.example .env      # sesuaikan DB_*, lalu buat basis datanya
composer setup
php artisan serve
```

Di terminal lain:

```sh
cd frontend
npm ci
npm run dev
```

Buka http://localhost:5173 dan pilih **Coba dengan data contoh**. PHP bawaan membatasi unggahan 2 MB; naikkan `upload_max_filesize` menjadi 6M bila ingin melampirkan bukti yang lebih besar.

Dengan Docker, backend dan tampilan berjalan di satu alamat:

```sh
cp .env.docker.example .env.docker      # isi APP_KEY dan DB_PASSWORD
docker compose --env-file .env.docker up -d --build --wait
```

Buka http://localhost:8080. Cara memasangnya di server ada di [docs/pasang.md](docs/pasang.md).

## Tes

```sh
cd backend && php artisan test      # hitungan, rantai riwayat, dan API
cd frontend && npm test             # antrean offline, pembaca slip, dan format
cd frontend && npm run e2e          # alur penuh di browser; atur BASE_URL ke server yang jalan
```

CI menjalankan tes server di SQLite dan MariaDB, lalu membangun image Docker dan menguji image itu lewat browser.

## Lisensi

[MIT](LICENSE)
