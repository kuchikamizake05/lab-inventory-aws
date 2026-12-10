# Inventaris Lab

Aplikasi inventaris peralatan laboratorium untuk tugas individu Cloud Computing **Week 14**. Pengguna bisa menambah, mencari, memfilter, mengubah, dan menghapus barang, serta melihat ringkasan stok. Aplikasi memakai data demo, bukan inventaris produksi.

**Deployment terverifikasi, 10 Desember 2026:** satu EC2 Amazon Linux 2023 di Sandbox AWS Academy Cloud Foundations, `us-east-1`. Docker Compose menjalankan web dan API. SQLite disimpan dalam volume bernama. Dashboard diakses lewat SSH tunnel, tanpa ALB atau ECR. Lingkungan ini adalah **Sandbox Cloud Foundations**, bukan enrollment AWS Learner Lab terpisah.

## Arsitektur as-built

```mermaid
flowchart LR
    B["Browser / curl · localhost:18144"]
    subgraph AWS["AWS Academy Sandbox · us-east-1"]
      subgraph EC2["EC2 · Amazon Linux 2023 · t3.micro"]
        SSH["sshd · TCP 22 · sumber IPv4 /32"]
        WEB["Web container · 127.0.0.1:8081 di host"]
        API["Node.js API · api:8080 · jaringan Compose"]
        DB[("SQLite · /data/inventory.sqlite · volume Docker pada EBS")]
        SSH -->|forward ke loopback| WEB
        WEB -->|proxy /api| API
        API -->|baca / tulis| DB
      end
    end
    B -->|SSH local port forwarding| SSH
```

| Komponen | Fungsi |
| --- | --- |
| Amazon EC2 dan EBS gp2 | Host aplikasi dan storage host untuk volume Docker. |
| Security group | SSH dari satu IPv4 /32. Port web dan API tidak dibuka ke internet. |
| Docker Engine, Compose, Buildx | Build dari source dan jalankan dua container. Base image `node:24-alpine` ditarik dari Docker Hub. |
| Node.js 24 dan SQLite | HTTP API dan database file dengan modul bawaan `node:sqlite`. |
| HTML/CSS/JS dan Inter | Dashboard tanpa framework atau CDN font. Lisensi Inter ada di [Inter-LICENSE.txt](web/Inter-LICENSE.txt). |

Satu instance dan SQLite cukup untuk demo, tetapi bukan desain high availability. Volume bertahan saat container dibuat ulang, bukan setelah volume dihapus atau akun Sandbox dibersihkan.

## Mulai cepat

Prasyarat: Docker + Compose + Buildx. Node.js 24 diperlukan untuk tes native; tidak ada dependensi npm yang perlu diinstal.

```sh
git clone https://github.com/kuchikamizake05/lab-inventory-aws.git
cd lab-inventory-aws
docker compose up --build -d --wait
curl -fsS http://127.0.0.1:8081/api/health
```

Buka [dashboard lokal](http://127.0.0.1:8081/). Untuk deployment EC2, SSH tunnel, tes, dan cleanup, lihat [runbook Week 14](Week14.md).

## Endpoint API

Gunakan prefiks `/api` dari browser atau curl melalui web. API internal Compose tidak memakai prefiks itu dan tidak punya host port.

| Metode | Path melalui web | Hasil sukses |
| --- | --- | --- |
| GET | `/api/health` | 200, status API |
| GET | `/api/items` | 200, daftar barang |
| POST | `/api/items` | 201, barang baru dengan UUID |
| GET | `/api/items/{id}` | 200, detail barang |
| PUT | `/api/items/{id}` | 200, nama dan jumlah diperbarui |
| DELETE | `/api/items/{id}` | 204, barang dihapus |

Contoh body POST/PUT: `{"name":"Laptop praktikum","quantity":3}`. Nama wajib diisi (maksimal 120 karakter); jumlah harus bilangan bulat tidak negatif. ID tidak dikenal mengembalikan 404.

## Hasil pengujian AWS

| Uji | Hasil yang diamati |
| --- | --- |
| CRUD | POST 201 → GET 200 → PUT 200 → DELETE 204 → GET 404. |
| Validasi | Jumlah negatif ditolak dengan HTTP 400. |
| Persistensi | ID yang sama dan jumlah 8 terbaca setelah container API dibuat ulang menggunakan volume yang sama. |
| Recovery | Saat API dimatikan, health via web 502. Setelah dinyalakan, health 200 dan data tetap terbaca. |
| Akses jaringan | Health via SSH tunnel 200; percobaan langsung ke port publik 8081 timeout. |

Uji recovery ini mencakup kegagalan **container API**, bukan pemulihan host EC2 atau pemulihan backup. Lihat [runbook Week 14](Week14.md) untuk cara mereproduksi hasil.

## Struktur repo

- `api.mjs`, `api.test.mjs`: API, skema SQLite, dan tes backend.
- `web/`: dashboard, proxy API, font, dan tes browser.
- `Dockerfile`, `web/Dockerfile`, `compose.yaml`: konfigurasi runtime.
- `verify-week14.sh`: pengujian end-to-end pada host Linux.

Dokumentasi deployment sebelumnya tersedia di [README Week 12 pada commit lama](https://github.com/kuchikamizake05/lab-inventory-aws/blob/7e314fc/README.md). Week 12 memakai penyimpanan memori; hasilnya tidak dipakai sebagai bukti persistensi Week 14.
