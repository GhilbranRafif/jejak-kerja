# Memasang JejakKerja di server

Yang dibutuhkan: VPS Linux dengan Docker (RAM 2 GB sudah lega) dan domain yang mengarah ke alamat IP server itu.

1. Ambil kodenya di server.

   ```sh
   git clone <alamat-repo> jejak-kerja && cd jejak-kerja
   cp .env.docker.example .env.docker
   ```

2. Isi `.env.docker`. `APP_KEY` dibuat dengan `echo "base64:$(openssl rand -base64 32)"`, `DB_PASSWORD` dengan `openssl rand -hex 16`. Buka tanda pagar pada bagian domain dan ganti dengan domainmu. Simpan `APP_KEY` baik-baik: semua sesi dan tautan ganti kata sandi bergantung padanya.

3. Jalankan. Sertifikat HTTPS dibuat otomatis.

   ```sh
   docker compose --env-file .env.docker up -d --build --wait
   ```

4. Memperbarui setelah ada perubahan:

   ```sh
   git pull && docker compose --env-file .env.docker up -d --build --wait
   ```

5. Cadangan basis data:

   ```sh
   docker compose --env-file .env.docker exec db sh -c 'mariadb-dump -uapp -p"$MARIADB_PASSWORD" app' > cadangan.sql
   ```

   Lampiran dan laporan pengguna ada di volume `app_files`, jadi cadangkan juga volume itu.

## Sebelum dipakai orang sungguhan

- Isi pengaturan `MAIL_*` supaya email ganti kata sandi terkirim.
- Data upah bersifat pribadi. Batasi siapa yang bisa masuk ke server dan simpan cadangan dalam keadaan terenkripsi.
- Kalau server ini berada di belakang proxy lain, misalnya Cloudflare, atur `trustProxies` di `backend/bootstrap/app.php` supaya batas permintaan dihitung per pengunjung.
