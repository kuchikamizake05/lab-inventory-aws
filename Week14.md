# Week 14 — Inventory Lab

## Arsitektur yang dijalankan

```text
Browser → SSH tunnel → EC2 loopback :8081 → Web container
                                              ↓ Docker network
                                              API :8080 → SQLite di volume inventory-data
```

Node.js 24, SQLite bawaan, HTML/JS tanpa dependensi npm, Docker Compose.
Port API tidak dipublikasikan oleh Compose. Web tidak punya login aplikasi,
jadi akses demo dibatasi lewat SSH tunnel, bukan membuka port ke internet.
SQLite cukup untuk satu host, tetapi tidak menyediakan failover lintas host.

Deployment berhasil diuji pada 10 Desember 2026 di Sandbox AWS Academy Cloud
Foundations (us-east-1): satu EC2 t3.micro, Amazon Linux 2023 x86_64, dan EBS gp2.
Lab memakai kunci bawaan `vockey` dan ingress TCP 22 dari satu IPv4 /32.
Tidak ada ALB, ECR, atau RDS. Pemilihan ini mengurangi biaya dan langkah konfigurasi,
dengan konsekuensi host dan volume tunggal menjadi titik kegagalan.

## Deployment dan bukti

1. Gunakan lingkungan akademik yang diterima penilai. Launch satu Amazon Linux
   2023 x86_64 dengan EBS gp2 dan security group SSH /32. Jangan buka 8080 atau 8081.
2. Transfer clone/source bersih ke EC2, tanpa key, database, atau file kredensial.
   Instal Docker Engine (`sudo dnf install -y docker`), jalankan
   `sudo systemctl enable --now docker`, lalu pasang plugin Docker Compose dan
   Buildx dari rilis resmi yang sesuai arsitektur host. Uji deploy memakai
   Docker Engine 25.0.18, Compose 5.8.1, dan Buildx 0.20.1.
   Dari folder repo, jalankan `sudo docker compose up --build -d --wait` dan
   `sudo docker compose ps`.
3. Dari komputer lokal, gunakan akses SSH yang diizinkan:
   `ssh -i <lab-key.pem> -N -o ExitOnForwardFailure=yes -L 127.0.0.1:18144:127.0.0.1:8081 ec2-user@<public-ip>`.
   Buka http://127.0.0.1:18144. Key tetap di komputer lokal, di luar repo.
   Gunakan data dummy. Jangan merekam credential atau menambah rule publik.
4. API dari web/proxy: GET /api/health, GET/POST /api/items,
   GET/PUT/DELETE /api/items/{id}. Via jaringan internal, hilangkan awalan /api.

| Uji | Ambil bukti |
| --- | --- |
| CRUD | POST 201, GET/PUT 200, DELETE 204, GET ulang 404. |
| Persistensi | Buat item lain dan simpan ID. Jalankan `docker compose up -d --force-recreate --wait api`. GET ID yang sama; rekam respons sebelum dan sesudah. |
| Keamanan | Tunjukkan binding web ke 127.0.0.1 dan API tanpa published port di `docker compose ps`. Tunjukkan request dari luar tanpa tunnel tidak bisa langsung ke port aplikasi, serta request via tunnel berhasil. |
| Recovery | `docker compose stop api`; GET /api/health seharusnya 502 melalui web. `docker compose start api`; tes GET /api/health 200 dan baca item lama. |

Untuk membuat satu log pengujian di EC2, dari repo jalankan
`set -o pipefail; sudo bash verify-week14.sh 2>&1 | tee week14-test.log`.
Pengujian ini membuat barang dummy sendiri dan menghapusnya setelah pemeriksaan.
Untuk tes lokal, jalankan `node --test api.test.mjs`. Tes browser opsional:
`python web/test_dashboard.py` dengan Python Playwright dan Chromium terinstal.

Hasil di EC2: CRUD lulus, input tidak valid ditolak, data tetap ada setelah
API container di-recreate, dan health berubah 502 → 200 setelah recovery.
Akses langsung port 8081 dari komputer penguji timeout, sementara tunnel
mengembalikan 200. Log mentah dan screenshot disimpan untuk paket penilaian;
repo publik hanya memuat rangkuman hasil.

## Video dan cleanup

Rekam 3–5 menit: arsitektur dan trade-off, demo CRUD web, persistensi/recovery
dan pembatasan akses, lalu walkthrough AWS Console. Pastikan link repo dan video
bisa dibuka penilai tanpa login akunmu. Periksa kredensial di file, riwayat Git,
screenshot, dan video sebelum publikasi.

Setelah bukti dan video tersimpan, `sudo docker compose down` menghentikan
aplikasi tanpa menghapus volume. Tutup tunnel dengan Ctrl+C, lalu hentikan atau
bersihkan hanya EC2, EBS, dan security group Week 14 sesuai kebutuhan penilaian.
Instance berhenti masih dapat menyisakan biaya storage. Jangan pakai
`docker compose down -v` kecuali data volume memang boleh dihapus. Akhir sesi
Sandbox menghapus resource lab: salin bukti sebelum timer berakhir.
