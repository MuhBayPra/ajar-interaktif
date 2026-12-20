import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FileUp,
  QrCode,
  ShieldCheck,
  Sparkles,
  BarChart3,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getAppSettings()]);

  return (
    <div className="min-h-dvh bg-[#FAF9F5] text-[#1C1917]">
      <header className="border-b border-[#E7E5E0] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight">{settings.appName}</span>
          </Link>

          <nav className="flex items-center gap-2.5">
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59]"
              >
                Buka Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-[#57534E] hover:bg-[#F3F1EB] hover:text-[#1C1917]"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59]"
                >
                  Daftar Guru
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-3xl">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-[#1C1917] sm:text-5xl">
              Ubah RPP &amp; Materi Ajar Menjadi Web Interaktif dalam Hitungan Menit
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#57534E]">
              Unggah dokumen PDF, Word, atau PowerPoint, susun prompt sesuai gaya mengajar Anda,
              lalu biarkan AI membangun simulasi, kuis, atau game edukatif siap pakai. Bagikan
              tautan atau QR Code ke siswa tanpa perlu login dan pantau nilai mereka secara
              otomatis.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={user ? "/studio/new" : "/register"}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59]"
              >
                {user ? "Buat Media Interaktif" : "Mulai Buat Sekarang"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={user ? "/dashboard" : "/login"}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[#D6D3CB] bg-white px-6 py-3 text-base font-semibold text-[#1C1917] transition-colors hover:bg-[#F3F1EB]"
              >
                {user ? "Lihat Koleksi Media" : "Masuk Akun Guru"}
              </Link>
            </div>
          </div>
        </section>

        <section className="border-t border-[#E7E5E0] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
              Alur Sederhana untuk Setiap Pertemuan Kelas
            </h2>
            <p className="mt-2 max-w-2xl text-[#57534E]">
              Dirancang agar guru tetap memegang kendali penuh atas konten, instruksi prompt, dan
              keamanan akses siswa.
            </p>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              <article className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F5] p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0FDFA] text-[#0F766E]">
                  <FileUp className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#1C1917]">
                  1. Upload Materi &amp; Atur Prompt
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  Dukung PDF, DOCX, PPTX, TXT, atau tempel teks RPP langsung. Gunakan template
                  Prompt Builder siap pakai lalu sesuaikan instruksinya secara bebas.
                </p>
              </article>

              <article className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F5] p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706]">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#1C1917]">
                  2. Generate, Pratinjau &amp; Revisi AI
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  Uji langsung tampilan Desktop, Tablet, dan HP siswa. Revisi lewat chat lanjutan,
                  edit kode HTML manual, atau kembalikan versi sebelumnya kapan saja.
                </p>
              </article>

              <article className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F5] p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0FDFA] text-[#0F766E]">
                  <QrCode className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#1C1917]">
                  3. Bagikan Link &amp; Rekap Nilai
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  Siswa membuka tautan atau memindai QR Code tanpa perlu membuat akun. Progres dan
                  skor otomatis tercatat ke dashboard guru dan siap diekspor ke CSV/Excel.
                </p>
              </article>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#E7E5E0] bg-white p-5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold text-[#1C1917]">
                    Terisolasi Aman dengan Sandboxed Iframe
                  </h3>
                  <p className="mt-1 text-sm text-[#57534E]">
                    Konten hasil AI dijalankan terpisah tanpa akses ke sesi guru maupun API internal
                    server, dilengkapi jembatan skor EduBridge yang terverifikasi.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[#E7E5E0] bg-white p-5">
                <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold text-[#1C1917]">
                    Siap Self-Hosted di VPS &amp; Coolify
                  </h3>
                  <p className="mt-1 text-sm text-[#57534E]">
                    Cukup 1 container aplikasi dan 1 database MySQL/MariaDB. Lengkap dengan kontrol
                    kode undangan guru dan batas kuota generate AI harian.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E7E5E0] bg-[#FAF9F5] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-sm text-[#78716C] sm:flex-row sm:px-6">
          <span>{settings.appName} — Platform Pembelajaran Interaktif Berbasis AI</span>
          <span>Dijalankan mandiri dengan Next.js, MySQL/MariaDB &amp; Gemini API</span>
        </div>
      </footer>
    </div>
  );
}
