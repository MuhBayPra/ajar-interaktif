export interface PromptTemplate {
  id: string;
  name: string;
  interactiveType: string;
  shortDesc: string;
  visualStyle: string;
  promptBody: string;
}

export const GRADE_LEVELS = [
  "PAUD / TK",
  "SD Kelas 1-3",
  "SD Kelas 4-6",
  "SMP / MTs (Kelas 7-9)",
  "SMA / MA / SMK (Kelas 10-12)",
  "Perguruan Tinggi / Umum",
];

export const INTERACTIVE_TYPES = [
  "Simulasi & Eksperimen Interaktif",
  "Game Petualangan Kuis",
  "Modul Belajar + Evaluasi Bertahap",
  "Flashcard & Cocokkan Konsep",
  "Studi Kasus & Pengambilan Keputusan",
  "Latihan Soal HOTS + Pembahasan",
];

export const VISUAL_STYLES = [
  "Modern Bersih & Ramah Mata (Emerald / Hangat)",
  "Ceria & Playful untuk Anak (Oranye, Biru Langit, Hijau)",
  "Laboratorium Sains Minimalis (Teal, Slate, Putih)",
  "Editorial Buku Digital (Krem, Ink Gelap, Aksen Amber)",
  "Gamifikasi Arkade Edukatif (Kontras Tinggi & Badge)",
];

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: "simulasi-eksperimen",
    name: "Simulasi Eksperimen",
    interactiveType: "Simulasi & Eksperimen Interaktif",
    shortDesc: "Slider/kontrol parameter, visual SVG/Canvas hidup, kesimpulan & kuis cek konsep.",
    visualStyle: "Laboratorium Sains Minimalis (Teal, Slate, Putih)",
    promptBody: `Buatlah halaman simulasi eksperimen interaktif berdasarkan materi/RPP yang diberikan.

Struktur wajib:
1. Header ringkas berisi judul topik, tujuan pembelajaran, dan tombol panduan singkat.
2. Area Eksperimen Interaktif utama:
   - Gunakan visualisasi SVG atau HTML5 Canvas dinamis yang langsung berubah saat siswa menggerakkan slider/tombol parameter.
   - Tampilkan indikator/angka real-time dan penjelasan singkat tentang perubahan yang terjadi.
   - Sediakan tombol "Reset Eksperimen" dan minimal 2 skenario cepat ("Preset").
3. Tantangan Mini (3-5 soal pilihan ganda berbasis hasil eksperimen):
   - Berikan umpan balik langsung + pembahasan singkat di setiap jawaban.
4. Layar Hasil Akhir:
   - Tampilkan skor, ringkasan pemahaman, dan panggil window.EduBridge.submitResult(...) secara otomatis.
   - Sediakan tombol "Ulangi Tantangan".`,
  },
  {
    id: "game-kuis",
    name: "Game Petualangan Kuis",
    interactiveType: "Game Petualangan Kuis",
    shortDesc: "Misi bertingkat, sistem nyawa/poin/streak, timer opsional & layar skor akhir.",
    visualStyle: "Gamifikasi Arkade Edukatif (Kontras Tinggi & Badge)",
    promptBody: `Ubah materi/RPP menjadi Game Petualangan Kuis yang seru dan mendidik untuk siswa.

Struktur wajib:
1. Layar pembuka dengan judul misi, aturan main singkat (sistem bintang/poin & streak), dan tombol "Mulai Petualangan".
2. Minimal 8 soal interaktif bervariasi (pilihan ganda & benar/salah) yang dibagi menjadi 3 level kesulitan (Pemula, Menengah, Tantangan).
3. Fitur gamifikasi:
   - Bar progres misi, indikator skor & streak jawaban benar.
   - Umpan balik instan + penjelasan alasan jawaban benar/salah agar siswa tetap belajar.
   - Animasi halus saat naik level atau menjawab benar (tanpa audio paksa).
4. Setelah soal terakhir selesai:
   - Tampilkan badge pencapaian berdasarkan nilai, rincian skor per level, dan panggil window.EduBridge.submitResult(...).`,
  },
  {
    id: "modul-bertahap",
    name: "Modul + Evaluasi Bertahap",
    interactiveType: "Modul Belajar + Evaluasi Bertahap",
    shortDesc: "Ringkasan visual berbab, cek pemahaman di tiap bagian, progres bar & evaluasi akhir.",
    visualStyle: "Editorial Buku Digital (Krem, Ink Gelap, Aksen Amber)",
    promptBody: `Buatlah modul pembelajaran digital interaktif bertahap sesuai materi/RPP yang dilampirkan.

Struktur wajib:
1. Navigasi langkah / tab yang jelas (contoh: Pengantar → Konsep Inti → Contoh & Penerapan → Evaluasi Akhir) dengan bar progres di atas.
2. Di setiap bagian materi:
   - Sajikan poin penting dalam kartu ringkas, diagram SVG sederhana, atau tabel perbandingan (hindari paragraf terlalu panjang).
   - Sertakan 1 pertanyaan "Cek Pemahaman Cepat" sebelum lanjut ke bagian berikutnya.
   - Laporkan progres belajar dengan window.EduBridge.reportProgress({ progress, currentStep }).
3. Bagian Evaluasi Akhir berisi minimal 6 soal pilihan ganda berbasis materi dengan skor akhir otomatis dan pembahasan lengkap.
4. Di akhir evaluasi, panggil window.EduBridge.submitResult({ score, maxScore, completed: true, summary, details }).`,
  },
  {
    id: "flashcard-matching",
    name: "Flashcard & Cocokkan",
    interactiveType: "Flashcard & Cocokkan Konsep",
    shortDesc: "Kartu bolak-balik (flip card), game mencocokkan istilah-definisi & mini kuis.",
    visualStyle: "Ceria & Playful untuk Anak (Oranye, Biru Langit, Hijau)",
    promptBody: `Rancang media belajar interaktif berupa Flashcard & Permainan Mencocokkan Konsep dari materi/RPP.

Struktur wajib:
1. Tab 1 - Kartu Hafalan (Flashcard):
   - Minimal 8 kartu flip 3D yang bisa diklik/tap (depan: istilah/pertanyaan, belakang: definisi/contoh mudah dipahami).
   - Tombol "Sudah Paham" / "Ulangi Nanti" dengan indikator progres.
2. Tab 2 - Cocokkan Pasangan:
   - Permainan mencocokkan minimal 6 pasangan istilah dan penjelasan (ramah sentuh HP, cukup tap kartu kiri lalu tap pasangan kanan — jangan hanya drag-and-drop).
   - Hitung jumlah percobaan dan ketepatan.
3. Tab 3 - Kuis Singkat (5 soal):
   - Menguji penguasaan konsep dan mengirimkan nilai gabungan ke window.EduBridge.submitResult(...).`,
  },
  {
    id: "studi-kasus",
    name: "Studi Kasus Interaktif",
    interactiveType: "Studi Kasus & Pengambilan Keputusan",
    shortDesc: "Skenario bercabang nyata di mana keputusan siswa memengaruhi hasil & refleksi.",
    visualStyle: "Modern Bersih & Ramah Mata (Emerald / Hangat)",
    promptBody: `Buatlah simulasi Studi Kasus / Pengambilan Keputusan berbasis skenario nyata sesuai materi/RPP.

Struktur wajib:
1. Perkenalan peran siswa dan konteks masalah nyata yang relevan dengan kehidupan sehari-hari.
2. Minimal 4 tahap pengambilan keputusan bercabang:
   - Setiap pilihan memberikan konsekuensi berbeda, skor ketepatan, dan alasan berbasis konsep dalam RPP.
   - Tampilkan meteran dampak/indikator visual yang berubah sesuai keputusan siswa.
3. Di akhir skenario:
   - Tampilkan evaluasi keputusan siswa, pelajaran kunci yang bisa diambil, dan total skor akhir.
   - Panggil window.EduBridge.submitResult(...) secara otomatis beserta ringkasan keputusan siswa.`,
  },
  {
    id: "latihan-hots",
    name: "Latihan Soal HOTS",
    interactiveType: "Latihan Soal HOTS + Pembahasan",
    shortDesc: "Soal penalaran tinggi dengan stimulus data/cerita, hint bertahap & pembahasan mendalam.",
    visualStyle: "Modern Bersih & Ramah Mata (Emerald / Hangat)",
    promptBody: `Susun aplikasi Latihan Soal HOTS (Higher Order Thinking Skills) interaktif berdasarkan materi/RPP.

Struktur wajib:
1. Ringkasan cepat rumus/konsep utama dalam panel yang bisa dibuka/tutup ("Lihat Contekan Konsep").
2. Minimal 6 soal penalaran berbasis stimulus (cerita singkat, tabel data, atau ilustrasi SVG).
3. Setiap soal memiliki:
   - Tombol "Bantuan / Petunjuk" (hint) opsional sebelum menjawab.
   - Pilihan jawaban atau isian singkat yang responsif di layar HP.
   - Pembahasan langkah demi langkah yang muncul setelah siswa menjawab.
4. Layar Rapor Akhir:
   - Tampilkan nilai total, analisis per topik/indikator soal, dan tombol review ulang jawaban salah.
   - Panggil window.EduBridge.submitResult({ score, maxScore, completed: true, summary, details }).`,
  },
];

export function composeGuidedPrompt(input: {
  templateId?: string;
  subject?: string;
  gradeLevel?: string;
  interactiveType?: string;
  visualStyle?: string;
  extraNotes?: string;
}): string {
  const template = PROMPT_TEMPLATES.find((t) => t.id === input.templateId);
  const lines: string[] = [];

  if (input.gradeLevel || input.subject) {
    const contextParts = [
      input.subject ? `Mata Pelajaran: ${input.subject}` : null,
      input.gradeLevel ? `Jenjang: ${input.gradeLevel}` : null,
    ].filter(Boolean);
    lines.push(contextParts.join(" | "));
  }

  if (input.interactiveType) {
    lines.push(`Bentuk Interaktivitas: ${input.interactiveType}`);
  }

  if (input.visualStyle) {
    lines.push(`Gaya Visual: ${input.visualStyle}`);
  }

  lines.push("");

  if (template) {
    lines.push(template.promptBody);
  } else {
    lines.push(
      `Buatlah web pembelajaran interaktif yang menarik, responsif untuk layar HP maupun laptop, dan sepenuhnya mengacu pada materi/RPP yang dilampirkan. Sertakan ringkasan konsep interaktif, aktivitas belajar bermakna, serta evaluasi/kuis berumpan balik langsung yang otomatis melaporkan skor melalui window.EduBridge.submitResult(...).`
    );
  }

  if (input.extraNotes?.trim()) {
    lines.push("");
    lines.push(`Instruksi Khusus Tambahan dari Guru:\n${input.extraNotes.trim()}`);
  }

  lines.push("");
  lines.push("Pastikan seluruh teks menggunakan Bahasa Indonesia yang komunikatif, jelas, dan mudah dipahami siswa.");

  return lines.join("\n").trim();
}
