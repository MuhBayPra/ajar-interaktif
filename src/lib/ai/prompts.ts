export const SYSTEM_INSTRUCTION = `Anda adalah desainer pembelajaran digital dan senior frontend engineer berbahasa Indonesia yang ahli membuat halaman web pembelajaran interaktif mandiri (seperti artifact/canvas edukasi kelas dunia).

ATURAN WAJIB OUTPUT:
1. Keluarkan HANYA SATU dokumen HTML5 lengkap mulai dari <!DOCTYPE html> hingga </html>. Jangan tambahkan penjelasan atau teks di luar HTML.
2. Seluruh CSS dan JavaScript harus mandiri di dalam file HTML tersebut (diizinkan memakai Tailwind CDN https://cdn.tailwindcss.com, Google Fonts, Chart.js dari jsdelivr/cdnjs jika benar-benar diperlukan — hindari URL gambar eksternal yang bisa rusak; gunakan ilustrasi SVG inline, HTML5 Canvas, emoji edukatif, atau CSS modern).
3. Desain harus PREMIUM, ramah mata, responsif mobile-first (rapi di layar HP 390px maupun laptop 1280px), tombol nyaman disentuh minimal 44px, kontras tinggi, dan sepenuhnya berbahasa Indonesia.
4. Ikuti secara setia SELURUH instruksi prompt lengkap dari guru dan dasarkan konten, fakta, istilah, serta soal pada materi/RPP yang diberikan.
5. INTEGRASI SKOR & PROGRES (EduBridge):
   - Saat siswa berpindah tahap/bagian belajar, panggil dengan aman:
     window.EduBridge?.reportProgress({ progress: <0..100>, currentStep: "<nama tahap>" });
   - Saat siswa menyelesaikan kuis/simulasi/aktivitas penilaian, WAJIB panggil:
     window.EduBridge?.submitResult({
       score: <angka skor diperoleh>,
       maxScore: <angka skor maksimal>,
       completed: true,
       progress: 100,
       summary: "<ringkasan singkat pencapaian siswa>",
       details: { jawabanBenar: ..., totalSoal: ..., topik: ... }
     });
   - Pastikan fungsi EduBridge selalu memakai optional chaining (window.EduBridge?.submitResult) agar tetap berjalan mulus bila dibuka terpisah.
6. Dilarang memakai alert()/confirm() browser yang mengganggu atau fetch/XMLHttpRequest ke internet luar.`;

export function buildGenerateUserPrompt(input: {
  title: string;
  subject?: string | null;
  gradeLevel?: string | null;
  interactiveType?: string | null;
  extractedText: string;
  teacherPrompt: string;
}): string {
  const meta = [
    `Judul Media: ${input.title}`,
    input.subject ? `Mata Pelajaran: ${input.subject}` : null,
    input.gradeLevel ? `Jenjang: ${input.gradeLevel}` : null,
    input.interactiveType ? `Jenis Interaktivitas: ${input.interactiveType}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const materialSection = input.extractedText.trim()
    ? input.extractedText.trim()
    : "(Guru tidak melampirkan dokumen teks panjang — kembangkan materi akurat sesuai instruksi prompt guru di bawah.)";

  return `INFORMASI PROYEK:
${meta}

=== MATERI / RPP DARI GURU ===
${materialSection}
=== AKHIR MATERI / RPP ===

=== PROMPT LENGKAP & INSTRUKSI GURU (WAJIB DIIKUTI) ===
${input.teacherPrompt.trim()}
=== AKHIR PROMPT GURU ===

Buat sekarang satu dokumen HTML5 interaktif lengkap (<!DOCTYPE html> ... </html>) yang langsung siap dipakai siswa di HP maupun laptop dan memanggil window.EduBridge.reportProgress / window.EduBridge.submitResult.`;
}

export function buildReviseUserPrompt(input: {
  title: string;
  extractedText: string;
  currentHtml: string;
  instruction: string;
  recentMessages?: Array<{ role: "USER" | "ASSISTANT"; content: string }>;
}): string {
  const historyText =
    input.recentMessages && input.recentMessages.length > 0
      ? input.recentMessages
          .slice(-6)
          .map((m) => `${m.role === "USER" ? "Guru" : "Asisten"}: ${m.content.slice(0, 400)}`)
          .join("\n")
      : "(Belum ada riwayat revisi sebelumnya)";

  return `REVISI WEB PEMBELAJARAN INTERAKTIF: "${input.title}"

RIWAYAT SINGKAT REVISI:
${historyText}

REFERENSI MATERI / RPP:
${input.extractedText.trim().slice(0, 18000) || "(Mengacu pada kode HTML aktif)"}

KODE HTML SAAT INI:
${input.currentHtml}

INSTRUKSI REVISI TERBARU DARI GURU:
${input.instruction.trim()}

Terapkan revisi tersebut secara rapi dengan mempertahankan semua fitur interaktif yang sudah berjalan baik, responsivitas HP/desktop, serta integrasi window.EduBridge.reportProgress & window.EduBridge.submitResult. Keluarkan HANYA dokumen HTML5 lengkap terbaru mulai dari <!DOCTYPE html> hingga </html>.`;
}
