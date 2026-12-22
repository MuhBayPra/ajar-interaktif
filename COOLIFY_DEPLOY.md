# Panduan Deploy AjarInteraktif di VPS Coolify (MySQL / MariaDB)

Arsitektur aplikasi ini sengaja dibuat sangat ringan: **cukup 1 container Aplikasi + 1 Database MySQL/MariaDB** (tanpa perlu MinIO/S3, Redis, atau backend terpisah).

---

## Langkah 1 — Buat Database MySQL atau MariaDB di Coolify

1. Buka dashboard **Coolify** → pilih **Project** & **Environment**.
2. Klik **+ New** → pilih **Database** → pilih **MySQL** (atau **MariaDB**).
3. Klik **Start** dan tunggu sampai statusnya *Running*.
4. Salin **Internal Connection URL** (`DATABASE_URL`), formatnya mirip:
   ```text
   mysql://mysql:PASSWORD_ACAK@nama-container-db:3306/default
   ```

---

## Langkah 2 — Tambahkan Aplikasi dari GitHub

1. Di project Coolify yang sama, klik **+ New** → **Public/Private Repository (GitHub)**.
2. Pilih repositori `MuhBayPra/ajar-interaktif`, branch `main`.
3. Pada bagian **Build Pack**, pilih **Dockerfile**.
4. Pada bagian **Ports Exposes**, pastikan bernilai `3000`.
5. Isi **Domains** sesuai domain/subdomain Anda, misalnya: `https://ajar.domainanda.com`.

---

## Langkah 3 — Isi Environment Variables (Hanya 4 Wajib)

Buka tab **Environment Variables** pada aplikasi di Coolify, lalu isi:

| Key | Value |
| --- | --- |
| `DATABASE_URL` | Tempel *Internal Connection URL* MySQL/MariaDB dari Langkah 1 |
| `GEMINI_API_KEY` | API key dari [Google AI Studio](https://aistudio.google.com) |
| `AUTH_SECRET` | String acak minimal 32 karakter (bisa jalankan `openssl rand -hex 32`) |
| `NEXT_PUBLIC_APP_URL` | Domain lengkap Anda dengan `https://`, misal `https://ajar.domainanda.com` |

*(Opsional)* Jika ingin mengaktifkan tombol **Lanjutkan dengan Google**, tambahkan juga:
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- Authorized Redirect URI di Google Cloud Console: `https://ajar.domainanda.com/api/auth/google/callback`

---

## Langkah 4 — Aktifkan Healthcheck & Deploy

1. Buka tab **Healthcheck** di Coolify:
   - Path: `/api/health`
   - Port: `3000`
2. Klik **Deploy**.
3. Saat container pertama kali menyala, `docker-entrypoint.sh` otomatis membuat seluruh tabel MySQL/MariaDB (`prisma db push`), lalu menjalankan server Next.js.

---

## Langkah 5 — Akun Pertama = Administrator

1. Buka `https://ajar.domainanda.com/register`.
2. **Akun pertama yang mendaftar otomatis menjadi `ADMIN`.**
3. Masuk ke menu **Admin** (`/dashboard/admin`) untuk:
   - Mengubah pendaftaran guru menjadi **Wajib Kode Undangan** (disarankan agar kuota Gemini API Anda aman).
   - Membuat kode undangan untuk guru sekolah Anda.
   - Mengatur **limit kredit AI guru** (default **`10 kredit`** per guru; bisa pilih reset **Per Hari** atau **Total Akun**, serta override limit khusus per guru di tabel daftar guru).
   - Mengatur **batas panjang karakter prompt awal, chat revisi, dan teks materi/RPP** agar pemakaian token tetap hemat.
   - Menekan tombol **Tarik Model dari Google** untuk mengambil daftar model Gemini terbaru langsung dari API Google, lalu mencentang & mengatur urutan prioritas *auto-fallback* tanpa perlu mengubah kode. Model yang terkena `429` / kuota `0` otomatis masuk *cooldown* sementara dan langsung dilewati ke model aktif berikutnya.

---

## Tips Pemeliharaan

- **Melihat Isi Database:** Gunakan **Adminer** / **phpMyAdmin** (1-klik di Coolify) atau **DBeaver** untuk membuka tabel MySQL seperti biasa.
- **Backup:** Aktifkan fitur *Scheduled Backup* bawaan Coolify pada resource database MySQL/MariaDB Anda (semua teks RPP, kode HTML hasil AI, dan rekap skor siswa tersimpan di database tersebut).
- **Update Aplikasi:** Cukup push perubahan ke GitHub — Coolify akan me-rebuild container dan menyinkronkan skema otomatis.
