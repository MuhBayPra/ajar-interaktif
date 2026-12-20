# AjarInteraktif

Platform web full-stack berbahasa Indonesia untuk mengubah materi ajar atau RPP (PDF, DOCX, PPTX, TXT, atau tempel teks langsung) menjadi **web pembelajaran interaktif mandiri** berbasis **Gemini API**, lalu membagikannya kepada siswa lewat tautan publik & QR Code dengan rekap skor otomatis.

## Fitur Utama

- **Upload & Ekstraksi RPP Otomatis:** Mendukung `.pdf`, `.docx`, `.pptx`, `.txt`, `.md`, atau teks langsung (tanpa perlu S3/MinIO).
- **Prompt Builder Terpandu + Prompt Lengkap:** 6 template siap pakai (Simulasi Eksperimen, Game Petualangan Kuis, Modul + Evaluasi Bertahap, Flashcard & Cocokkan, Studi Kasus, Latihan HOTS) yang mengisi editor prompt penuh dan bebas diedit guru.
- **Studio Preview & Revisi Iteratif:** Pratinjau responsif Desktop/Tablet/HP, chat revisi AI, editor kode HTML manual, serta riwayat versi (`v1`, `v2`, ...) dengan rollback 1-klik.
- **Keamanan Sandboxed Iframe + `EduBridge`:** Web hasil AI dijalankan terisolasi tanpa akses cookie guru; skor & progres dikirim aman melalui `postMessage` (`window.EduBridge`).
- **Tautan Publik & QR Code:** Siswa cukup membuka `/p/[slug]` (tanpa akun), opsional mengisi Nama & Kelas, dan guru dapat memantau **Rekap Nilai** serta mengekspor **CSV (Excel)**.
- **Panel Admin & Kontrol Kuota:** Akun pertama otomatis menjadi Admin. Mendukung mode pendaftaran terbuka / kode undangan (`INVITE_ONLY`), batas kuota harian generate AI per guru, dan pilihan model Gemini.

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript, Tailwind CSS)
- **Database:** MySQL 8 / MariaDB + Prisma ORM (`provider = "mysql"`)
- **AI Engine:** Gemini API (`@google/genai`)
- **Deployment:** Siap 1-klik di **VPS Coolify** via `Dockerfile`

Lihat panduan deploy lengkap di [COOLIFY_DEPLOY.md](./COOLIFY_DEPLOY.md).

## Pengembangan Lokal

```bash
cp .env.example .env
# Sesuaikan DATABASE_URL dan GEMINI_API_KEY
npm install
npx prisma db push
npm run dev
```

Untuk menjalankan unit test:

```bash
npm test
```
