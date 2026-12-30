# Rancangan JejakKerja

Disetujui konsepnya oleh pemilik proyek pada 30 Desember 2026; detail di bawah adalah keputusan pembangun.

## Masalah
Pekerja sering lembur tanpa menyimpan catatan. Saat upah lembur kurang, mereka tidak bisa menunjukkan kapan mereka bekerja dan berapa seharusnya dibayar. Aplikasi lembur yang ada umumnya dibuat untuk perusahaan.

## Tujuan
- Mencatat jam masuk dan pulang sekali tekan, termasuk saat tidak ada internet.
- Menyimpan riwayat yang perubahannya selalu terlihat.
- Menghitung upah lembur dan THR, dengan alasan dan dasar hukum untuk tiap angka.
- Membandingkan hitungan dengan slip gaji.
- Membuat laporan PDF yang keasliannya dapat diperiksa siapa pun.

## Bukan tujuan
- Memberi nasihat hukum atau menjamin hasil sengketa.
- Sistem absensi untuk perusahaan.
- Mengirim aduan otomatis ke pemerintah.

## Pendekatan yang dipertimbangkan
| Pendekatan | Untung | Rugi |
|---|---|---|
| **API Laravel + PWA React (dipilih)** | Jalan offline, API bisa dipakai aplikasi lain | Dua basis kode |
| Laravel + Inertia | Lebih sedikit kode | Pencatatan offline sulit |
| Semua di browser tanpa server | Paling privat | Tidak ada waktu server sebagai pembanding, data hilang bersama perangkat |

## Aturan perhitungan
| Tanggal kerja | Dasar |
|---|---|
| Sebelum 28 Oktober 2026 | PP 35/2021 Pasal 21, 26, 28, 31, 32, 33 |
| Mulai 28 Oktober 2026 | UU 27/2026 Pasal 115, 116, 125; PP 35/2021 selama tidak bertentangan (UU 27/2026 Pasal 310) |

- Semua uang disimpan sebagai rupiah bulat. Pembulatan hanya terjadi sekali, di hasil akhir per hari.
- Menit pecahan dihitung proporsional karena aturan tidak menetapkan pembulatan.
- Beberapa catatan pada tanggal yang sama digabung sebelum dihitung. Sif lewat tengah malam masuk ke tanggal mulainya.
- Lembur hari kerja di atas 4 jam sehari atau 18 jam seminggu tetap dihitung, tetapi diberi peringatan.
- Jam di hari libur yang melewati tabel pengali **tidak** dihitung dan ditampilkan terpisah.
- Dasar 75% (PP 35/2021 Pasal 32 ayat 4) hanya dipakai sebelum 28 Oktober 2026. UU 27/2026 menetapkan (upah pokok + tunjangan tetap) / 173 dan tidak mengulang aturan 75%.
- THR: Permenaker 6/2016. Masa kerja dihitung dalam bulan penuh.

## Riwayat yang tidak bisa diubah diam-diam
Setiap tindakan menjadi peristiwa baru; tidak ada peristiwa yang ditimpa. Tiap peristiwa menyimpan sidik SHA-256 dari isinya dan sidik peristiwa sebelumnya. Peristiwa menyimpan jam perangkat **dan** jam server, sehingga catatan yang dikirim belakangan terlihat jelas.

Batasnya: rantai ini membuktikan data tidak berubah setelah diterima. Rantai ini tidak membuktikan bahwa isi yang dimasukkan pengguna benar, dan pengelola server secara teori dapat menyusun ulang seluruh rantai. Laporan yang sudah diunduh menjadi pembanding di luar server.

## Privasi
- Foto slip dibaca di browser dan tidak diunggah.
- Lokasi tidak pernah dikumpulkan.
- Halaman verifikasi publik tidak menampilkan nama, perusahaan, atau upah.
- Pengguna dapat mengekspor dan menghapus seluruh datanya.
- Akun demo berisi data fiktif dan dihapus otomatis setelah 24 jam.
