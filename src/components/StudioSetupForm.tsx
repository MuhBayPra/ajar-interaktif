"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  composeGuidedPrompt,
  GRADE_LEVELS,
  INTERACTIVE_TYPES,
  PROMPT_TEMPLATES,
  VISUAL_STYLES,
} from "@/lib/ai/templates";

interface StudioSetupFormProps {
  defaultModel?: string;
  limits?: {
    maxPromptChars: number;
    maxMaterialChars: number;
  };
  quota?: {
    used: number;
    limit: number;
    remaining: number;
    period?: "DAILY" | "TOTAL";
    unlimited: boolean;
    allowed: boolean;
  };
  initialProject?: {
    id: string;
    title: string;
    subject: string | null;
    gradeLevel: string | null;
    interactiveType: string | null;
    sourceFileName: string | null;
    extractedText: string;
    basePrompt: string;
    requireStudentInfo: boolean;
  };
  onGenerated?: () => void;
}

export function StudioSetupForm({
  defaultModel,
  limits,
  quota,
  initialProject,
  onGenerated,
}: StudioSetupFormProps) {
  const maxPromptChars = limits?.maxPromptChars ?? 4000;
  const maxMaterialChars = limits?.maxMaterialChars ?? 15000;
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initialProject?.title || "");
  const [subject, setSubject] = useState(initialProject?.subject || "");
  const [gradeLevel, setGradeLevel] = useState(
    initialProject?.gradeLevel || GRADE_LEVELS[3]
  );
  const [interactiveType, setInteractiveType] = useState(
    initialProject?.interactiveType || INTERACTIVE_TYPES[0]
  );
  const [visualStyle, setVisualStyle] = useState(VISUAL_STYLES[0]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(PROMPT_TEMPLATES[0].id);
  const [extraNotes, setExtraNotes] = useState("");

  const [sourceTab, setSourceTab] = useState<"upload" | "paste">(
    initialProject?.extractedText && !initialProject?.sourceFileName ? "paste" : "upload"
  );
  const [sourceFileName, setSourceFileName] = useState(
    initialProject?.sourceFileName || ""
  );
  const [extractedText, setExtractedText] = useState(
    initialProject?.extractedText || ""
  );
  const [extractInfo, setExtractInfo] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const [basePrompt, setBasePrompt] = useState(
    initialProject?.basePrompt ||
      composeGuidedPrompt({
        templateId: PROMPT_TEMPLATES[0].id,
        gradeLevel: GRADE_LEVELS[3],
        interactiveType: INTERACTIVE_TYPES[0],
        visualStyle: VISUAL_STYLES[0],
      })
  );
  const model = defaultModel || "auto";
  const [requireStudentInfo, setRequireStudentInfo] = useState(
    initialProject?.requireStudentInfo ?? true
  );

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  async function processFile(file: File) {
    setUploading(true);
    setError("");
    setExtractInfo("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload/extract", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal membaca isi file.");
        return;
      }
      setSourceFileName(data.fileName);
      setExtractedText(data.text);
      setExtractInfo(
        `Berhasil mengekstrak ${data.wordCount.toLocaleString("id-ID")} kata (${data.fileType.toUpperCase()})${
          data.truncated ? " · Dipotong ke 60.000 karakter agar optimal untuk AI" : ""
        }`
      );
      if (!title.trim()) {
        const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
        setTitle(cleanTitle.slice(0, 100));
      }
    } catch {
      setError("Gagal mengunggah file. Periksa koneksi Anda.");
    } finally {
      setUploading(false);
    }
  }

  function applyTemplate(templateId: string) {
    setSelectedTemplateId(templateId);
    const tpl = PROMPT_TEMPLATES.find((t) => t.id === templateId);
    const nextType = tpl?.interactiveType || interactiveType;
    const nextStyle = tpl?.visualStyle || visualStyle;
    setInteractiveType(nextType);
    setVisualStyle(nextStyle);
    setBasePrompt(
      composeGuidedPrompt({
        templateId,
        subject,
        gradeLevel,
        interactiveType: nextType,
        visualStyle: nextStyle,
        extraNotes,
      })
    );
  }

  function handleComposePrompt() {
    setBasePrompt(
      composeGuidedPrompt({
        templateId: selectedTemplateId,
        subject,
        gradeLevel,
        interactiveType,
        visualStyle,
        extraNotes,
      })
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (quota && !quota.allowed) {
      setError(
        `Kredit AI Anda (${quota.limit} kredit) sudah habis. Hubungi Admin untuk menambah limit kredit.`
      );
      return;
    }
    if (title.trim().length < 3) {
      setError("Judul media minimal 3 karakter.");
      return;
    }
    if (basePrompt.trim().length < 10) {
      setError("Isi prompt lengkap minimal 10 karakter.");
      return;
    }
    if (basePrompt.trim().length > maxPromptChars) {
      setError(
        `Panjang prompt melebihi batas Admin (${basePrompt.trim().length.toLocaleString("id-ID")} / ${maxPromptChars.toLocaleString("id-ID")} karakter).`
      );
      return;
    }
    if (extractedText.length > maxMaterialChars) {
      setError(
        `Panjang teks materi/RPP melebihi batas Admin (${extractedText.length.toLocaleString("id-ID")} / ${maxMaterialChars.toLocaleString("id-ID")} karakter).`
      );
      return;
    }

    setGenerating(true);
    try {
      let projectId = initialProject?.id;

      if (!projectId) {
        const createRes = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            subject: subject.trim() || null,
            gradeLevel,
            interactiveType,
            sourceFileName: sourceFileName || null,
            extractedText,
            basePrompt: basePrompt.trim(),
            requireStudentInfo,
          }),
        });
        const createData = await createRes.json();
        if (!createRes.ok) {
          setError(createData.error || "Gagal menyimpan proyek.");
          setGenerating(false);
          return;
        }
        projectId = createData.project.id;
      } else {
        await fetch(`/api/projects/${projectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            subject: subject.trim() || null,
            gradeLevel,
            interactiveType,
            sourceFileName: sourceFileName || null,
            extractedText,
            basePrompt: basePrompt.trim(),
            requireStudentInfo,
          }),
        });
      }

      const genRes = await fetch(`/api/projects/${projectId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          overridePrompt: basePrompt.trim(),
          overrideExtractedText: extractedText,
        }),
      });
      const genData = await genRes.json();
      if (!genRes.ok) {
        setError(genData.error || "Gagal generate web interaktif dengan AI.");
        // Keep user on the newly created project if it was already saved
        if (!initialProject?.id && projectId) {
          router.push(`/studio/${projectId}`);
        }
        setGenerating(false);
        return;
      }

      if (onGenerated) {
        onGenerated();
      } else {
        router.push(`/studio/${projectId}`);
        router.refresh();
      }
    } catch {
      setError("Koneksi gagal saat menghubungi server AI.");
      setGenerating(false);
    }
  }

  const wordCount = extractedText.trim()
    ? extractedText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Step 1: Metadata & Materi */}
      <section className="rounded-2xl border border-[#E7E5E0] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#1C1917]">
          1. Identitas &amp; Sumber Materi / RPP
        </h2>
        <p className="mt-1 text-sm text-[#57534E]">
          Unggah dokumen PDF, DOCX, PPTX, TXT, atau tempel teks materi secara langsung.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="studio-title"
              className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
            >
              Judul Media Pembelajaran <span className="text-red-600">*</span>
            </label>
            <input
              id="studio-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Simulasi Fotosintesis & Kuis Kelas 7"
              className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 text-[#1C1917] placeholder:text-[#A8A29E]"
            />
          </div>

          <div>
            <label
              htmlFor="studio-subject"
              className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
            >
              Mata Pelajaran
            </label>
            <input
              id="studio-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Contoh: IPA / Matematika / Bahasa Indonesia"
              className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 text-[#1C1917] placeholder:text-[#A8A29E]"
            />
          </div>

          <div>
            <label
              htmlFor="studio-grade"
              className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
            >
              Jenjang / Kelas
            </label>
            <select
              id="studio-grade"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 text-[#1C1917]"
            >
              {GRADE_LEVELS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-3 flex gap-2 border-b border-[#E7E5E0]">
            <button
              type="button"
              onClick={() => setSourceTab("upload")}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${
                sourceTab === "upload"
                  ? "border-[#0F766E] text-[#0F766E]"
                  : "border-transparent text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              Upload File RPP/Materi
            </button>
            <button
              type="button"
              onClick={() => setSourceTab("paste")}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${
                sourceTab === "paste"
                  ? "border-[#0F766E] text-[#0F766E]"
                  : "border-transparent text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Tempel Teks Langsung
            </button>
          </div>

          {sourceTab === "upload" && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) processFile(file);
              }}
              className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                dragging
                  ? "border-[#0F766E] bg-[#F0FDFA]"
                  : "border-[#D6D3CB] bg-[#FAF9F5]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.pptx,.txt,.md"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processFile(file);
                }}
                className="sr-only"
                id="rpp-file-input"
              />
              {uploading ? (
                <div className="flex flex-col items-center gap-2 py-2 text-[#0F766E]">
                  <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                  <span className="text-sm font-semibold">Mengekstrak isi dokumen...</span>
                </div>
              ) : (
                <>
                  <FileUp className="mx-auto h-8 w-8 text-[#0F766E]" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                    Tarik &amp; lepas file RPP/materi di sini
                  </p>
                  <p className="mt-1 text-xs text-[#78716C]">
                    Format PDF, DOCX, PPTX, TXT, atau MD (maks. 10 MB)
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#D6D3CB] bg-white px-4 py-2 text-sm font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                  >
                    Pilih File dari Perangkat
                  </button>
                  {sourceFileName && (
                    <p className="mt-3 text-xs font-medium text-[#0F766E]">
                      File aktif: {sourceFileName}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {extractInfo && (
            <div role="status" className="mt-3 rounded-xl bg-teal-50 px-3.5 py-2 text-xs font-medium text-teal-800">
              {extractInfo}
            </div>
          )}

          <div className="mt-4">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="studio-material-text"
                className="block text-sm font-semibold text-[#1C1917]"
              >
                Isi Teks Materi / RPP (dapat disunting)
              </label>
              <span
                className={`text-xs font-medium ${
                  extractedText.length > maxMaterialChars
                    ? "text-red-600 font-semibold"
                    : "text-[#78716C]"
                }`}
              >
                {wordCount.toLocaleString("id-ID")} kata ·{" "}
                {extractedText.length.toLocaleString("id-ID")} /{" "}
                {maxMaterialChars.toLocaleString("id-ID")} karakter
              </span>
            </div>
            <textarea
              id="studio-material-text"
              rows={7}
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              placeholder="Tempel ringkasan materi, tujuan pembelajaran, RPP, atau daftar soal di sini. Jika Anda mengunggah file di atas, hasil ekstraksi akan muncul otomatis di kotak ini."
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#1C1917] placeholder:text-[#A8A29E] ${
                extractedText.length > maxMaterialChars
                  ? "border-red-400 focus:border-red-500"
                  : "border-[#D6D3CB]"
              }`}
            />
            {extractedText.length > maxMaterialChars && (
              <p className="mt-1 text-xs font-medium text-red-600">
                Teks materi melebihi batas Admin ({maxMaterialChars.toLocaleString("id-ID")} karakter).
                Ringkas teks terlebih dahulu sebelum generate.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Step 2: Prompt Builder + Full Prompt Editor */}
      <section className="rounded-2xl border border-[#E7E5E0] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1C1917]">
              2. Prompt Builder &amp; Instruksi Lengkap Guru
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Pilih template siap pakai untuk memulai cepat, lalu ubah atau tulis prompt lengkap
              sesuai kebutuhan pembelajaran Anda.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PROMPT_TEMPLATES.map((tpl) => {
            const active = selectedTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl.id)}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? "border-[#0F766E] bg-[#F0FDFA]"
                    : "border-[#E7E5E0] bg-[#FAF9F5] hover:border-[#D6D3CB] hover:bg-white"
                }`}
              >
                <div className="text-sm font-bold text-[#1C1917]">{tpl.name}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{tpl.shortDesc}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid gap-4 rounded-xl border border-[#E7E5E0] bg-[#FAF9F5] p-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="studio-type"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
            >
              Bentuk Interaktivitas
            </label>
            <select
              id="studio-type"
              value={interactiveType}
              onChange={(e) => setInteractiveType(e.target.value)}
              className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm text-[#1C1917]"
            >
              {INTERACTIVE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="studio-style"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
            >
              Gaya Visual
            </label>
            <select
              id="studio-style"
              value={visualStyle}
              onChange={(e) => setVisualStyle(e.target.value)}
              className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm text-[#1C1917]"
            >
              {VISUAL_STYLES.map((style) => (
                <option key={style} value={style}>
                  {style}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="studio-notes"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
              >
                Catatan Tambahan (Opsional)
              </label>
              <input
                id="studio-notes"
                type="text"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder="Misal: Sertakan 10 soal pilihan ganda, bahasa santai, cocok untuk diskusi kelompok"
                className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E]"
              />
            </div>
            <button
              type="button"
              onClick={handleComposePrompt}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#0F766E] bg-white px-4 py-2 text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDFA] shrink-0"
            >
              <Wand2 className="h-4 w-4" aria-hidden="true" />
              Susun ke Kotak Prompt
            </button>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="studio-full-prompt"
              className="block text-sm font-semibold text-[#1C1917]"
            >
              Prompt Lengkap untuk AI <span className="text-red-600">*</span>
            </label>
            <span
              className={`text-xs font-medium ${
                basePrompt.trim().length > maxPromptChars
                  ? "text-red-600 font-semibold"
                  : "text-[#78716C]"
              }`}
            >
              {basePrompt.trim().length.toLocaleString("id-ID")} /{" "}
              {maxPromptChars.toLocaleString("id-ID")} karakter
            </span>
          </div>
          <textarea
            id="studio-full-prompt"
            rows={10}
            required
            value={basePrompt}
            onChange={(e) => setBasePrompt(e.target.value)}
            placeholder="Tulis instruksi lengkap web interaktif yang Anda inginkan..."
            className={`w-full rounded-xl border bg-white px-3.5 py-3 font-mono text-sm leading-relaxed text-[#1C1917] placeholder:text-[#A8A29E] ${
              basePrompt.trim().length > maxPromptChars
                ? "border-red-400 focus:border-red-500"
                : "border-[#D6D3CB]"
            }`}
          />
          {basePrompt.trim().length > maxPromptChars ? (
            <p className="mt-1.5 text-xs font-medium text-red-600">
              Panjang prompt melebihi batas Admin ({maxPromptChars.toLocaleString("id-ID")} karakter).
              Persingkat instruksi Anda sebelum generate.
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-[#78716C]">
              AI akan mengikuti instruksi lengkap ini secara setia dan otomatis menyambungkan skor
              kuis/aktivitas ke dashboard Rekap Nilai via <code className="font-mono">EduBridge</code>.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-4 border-t border-[#E7E5E0] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CCFBF1] bg-[#F0FDFA] px-3 py-1.5 text-xs font-semibold text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Mode AI: {model === "auto" || !model ? "Otomatis (Auto-Fallback)" : model}
            </span>

            {quota && (
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  quota.unlimited
                    ? "border-[#E7E5E0] bg-[#FAF9F5] text-[#57534E]"
                    : quota.remaining === 0
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {quota.unlimited
                  ? "Kredit: ∞ (Admin)"
                  : `Sisa kredit: ${quota.remaining} / ${quota.limit}${
                      quota.period === "TOTAL" ? " total" : " hari ini"
                    }`}
              </span>
            )}

            <label className="inline-flex items-center gap-2 text-sm text-[#57534E] cursor-pointer">
              <input
                type="checkbox"
                checked={requireStudentInfo}
                onChange={(e) => setRequireStudentInfo(e.target.checked)}
                className="h-4 w-4 accent-[#0F766E]"
              />
              Minta Nama &amp; Kelas siswa
            </label>
          </div>

          <button
            type="submit"
            disabled={
              generating ||
              extractedText.length > maxMaterialChars ||
              basePrompt.trim().length > maxPromptChars ||
              Boolean(quota && !quota.allowed)
            }
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#115E59] disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Sedang Membangun Web Interaktif...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {initialProject ? "Generate Ulang Web Interaktif" : "Generate Web Interaktif"}
              </>
            )}
          </button>
        </div>
      </section>
    </form>
  );
}
