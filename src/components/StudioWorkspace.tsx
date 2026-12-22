"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Code2,
  Eye,
  FileEdit,
  History,
  Loader2,
  Monitor,
  QrCode,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Tablet,
} from "lucide-react";
import { ShareModal } from "@/components/ShareModal";
import { StudioSetupForm } from "@/components/StudioSetupForm";
import { wrapInteractiveHtml } from "@/lib/sandbox/edubridge";

export interface StudioVersion {
  id: string;
  versionNumber: number;
  instruction: string;
  htmlContent: string;
  modelUsed: string;
  createdAt: string;
}

export interface StudioMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  versionId: string | null;
  createdAt: string;
}

export interface StudioProject {
  id: string;
  title: string;
  slug: string;
  subject: string | null;
  gradeLevel: string | null;
  interactiveType: string | null;
  sourceFileName: string | null;
  extractedText: string;
  basePrompt: string;
  status: "DRAFT" | "PUBLISHED";
  isLinkActive: boolean;
  requireStudentInfo: boolean;
  activeVersionId: string | null;
  versions: StudioVersion[];
  messages: StudioMessage[];
}

interface StudioQuota {
  used: number;
  limit: number;
  remaining: number;
  period?: "DAILY" | "TOTAL";
  unlimited: boolean;
  allowed: boolean;
}

interface StudioWorkspaceProps {
  initialProject: StudioProject;
  defaultModel: string;
  limits?: {
    maxPromptChars: number;
    maxRevisionChars: number;
    maxMaterialChars: number;
  };
  initialQuota?: StudioQuota;
}

const QUICK_REVISIONS = [
  "Perbesar ukuran font dan tombol agar lebih nyaman di layar HP",
  "Tambahkan 3 soal kuis evaluasi lagi lengkap dengan pembahasan",
  "Ubah warna tampilan agar lebih cerah, ramah, dan menarik",
  "Tambahkan tombol Reset / Ulangi di bagian akhir aktivitas",
];

export function StudioWorkspace({
  initialProject,
  defaultModel,
  limits,
  initialQuota,
}: StudioWorkspaceProps) {
  const maxRevisionChars = limits?.maxRevisionChars ?? 1000;
  const [project, setProject] = useState<StudioProject>(initialProject);
  const [quota, setQuota] = useState<StudioQuota | undefined>(initialQuota);
  const [showSetup, setShowSetup] = useState(initialProject.versions.length === 0);
  const [leftTab, setLeftTab] = useState<"chat" | "versions">("chat");
  const [rightTab, setRightTab] = useState<"preview" | "code">("preview");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [instruction, setInstruction] = useState("");
  const model = defaultModel || "auto";
  const [revising, setRevising] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [error, setError] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [bridgeToast, setBridgeToast] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const activeVersion = useMemo(
    () =>
      project.versions.find((v) => v.id === project.activeVersionId) ??
      project.versions[0] ??
      null,
    [project.versions, project.activeVersionId]
  );

  const [codeDraft, setCodeDraft] = useState(activeVersion?.htmlContent || "");

  useEffect(() => {
    setCodeDraft(activeVersion?.htmlContent || "");
  }, [activeVersion?.id, activeVersion?.htmlContent]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [project.messages.length]);

  const wrappedPreviewHtml = useMemo(() => {
    if (!activeVersion) return "";
    return wrapInteractiveHtml(activeVersion.htmlContent, { title: project.title });
  }, [activeVersion, project.title]);

  // Listen to EduBridge test events inside Studio preview
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data;
      if (!data || data.source !== "ajar-edubridge") return;

      if (data.action === "progress") {
        setBridgeToast(`EduBridge Uji Progres: ${data.payload?.progress ?? 0}%`);
      } else if (data.action === "result") {
        const s = data.payload?.score;
        const m = data.payload?.maxScore;
        setBridgeToast(
          `EduBridge Uji Skor Diterima: ${
            s !== null && m !== null ? `${s} / ${m}` : "Selesai"
          } (siap tercatat saat siswa mengerjakan)`
        );
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  async function refreshProject() {
    const [projRes, meRes] = await Promise.all([
      fetch(`/api/projects/${project.id}`),
      fetch("/api/auth/me"),
    ]);
    if (projRes.ok) {
      const data = await projRes.json();
      setProject(data.project);
      setShowSetup(false);
    }
    if (meRes.ok) {
      const meData = await meRes.json();
      if (meData.quota) {
        setQuota(meData.quota);
      }
    }
  }

  async function handleRevise(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const text = instruction.trim();
    if (text.length < 4 || revising) return;
    if (quota && !quota.allowed) {
      setError(
        `Kredit AI Anda (${quota.limit} kredit) sudah habis. Hubungi Admin untuk menambah limit kredit.`
      );
      return;
    }
    if (text.length > maxRevisionChars) {
      setError(
        `Instruksi revisi terlalu panjang (${text.length.toLocaleString("id-ID")} / ${maxRevisionChars.toLocaleString("id-ID")} karakter).`
      );
      return;
    }

    setRevising(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${project.id}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction: text, model }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menerapkan revisi AI.");
        if (data.quota) setQuota(data.quota);
        return;
      }
      setProject(data.project);
      if (data.quota) setQuota(data.quota);
      setInstruction("");
      setRightTab("preview");
    } catch {
      setError("Koneksi gagal saat mengirim revisi.");
    } finally {
      setRevising(false);
    }
  }

  async function handleRollback(versionId: string) {
    setError("");
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activeVersionId: versionId }),
    });
    const data = await res.json();
    if (res.ok) {
      setProject(data.project);
      setRightTab("preview");
    } else {
      setError(data.error || "Gagal mengaktifkan versi tersebut.");
    }
  }

  async function handleSaveManualCode() {
    setSavingCode(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${project.id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          htmlContent: codeDraft,
          instruction: "Edit kode HTML manual oleh guru",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan kode HTML.");
        return;
      }
      setProject(data.project);
      setRightTab("preview");
    } catch {
      setError("Koneksi gagal saat menyimpan kode.");
    } finally {
      setSavingCode(false);
    }
  }

  const viewportWidth =
    viewport === "mobile" ? "390px" : viewport === "tablet" ? "768px" : "100%";

  if (showSetup) {
    return (
      <div className="min-h-dvh bg-[#FAF9F5]">
        <header className="sticky top-0 z-20 border-b border-[#E7E5E0] bg-white px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#57534E] hover:text-[#1C1917]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Dashboard
            </Link>
            {project.versions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSetup(false)}
                className="rounded-xl border border-[#D6D3CB] px-3 py-1.5 text-sm font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
              >
                Kembali ke Pratinjau
              </button>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <h1 className="text-2xl font-bold text-[#1C1917]">
            Edit Materi &amp; Prompt — {project.title}
          </h1>
          <p className="mt-1 mb-6 text-sm text-[#57534E]">
            Perbarui dokumen sumber atau prompt lengkap lalu generate ulang versi baru.
          </p>
          <StudioSetupForm
            defaultModel={defaultModel}
            limits={
              limits
                ? {
                    maxPromptChars: limits.maxPromptChars,
                    maxMaterialChars: limits.maxMaterialChars,
                  }
                : undefined
            }
            quota={quota}
            initialProject={project}
            onGenerated={refreshProject}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-[#FAF9F5]">
      {/* Studio Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E0] bg-white px-3 py-2.5 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E7E5E0] text-[#57534E] hover:bg-[#F3F1EB] hover:text-[#1C1917]"
            title="Kembali ke Dashboard"
            aria-label="Kembali ke Dashboard"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-[#1C1917] sm:text-base">
              {project.title}
            </h1>
            <div className="flex items-center gap-2 text-xs text-[#78716C]">
              {activeVersion && <span>Versi aktif: v{activeVersion.versionNumber}</span>}
              <span
                className={
                  project.status === "PUBLISHED" && project.isLinkActive
                    ? "font-semibold text-[#0F766E]"
                    : "text-[#78716C]"
                }
              >
                {project.status === "PUBLISHED" && project.isLinkActive
                  ? "• Link Aktif"
                  : "• Draf / Nonaktif"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSetup(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
          >
            <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Materi &amp; Prompt</span>
          </button>

          <Link
            href={`/dashboard/projects/${project.id}/results`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Rekap</span>
          </Link>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#115E59]"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            Publish &amp; Bagikan
          </button>
        </div>
      </header>

      {/* Main Split Pane */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left Panel: Chat Revisi & Riwayat Versi */}
        <aside className="flex max-h-[42dvh] w-full shrink-0 flex-col border-b border-[#E7E5E0] bg-white lg:max-h-none lg:w-[370px] lg:border-b-0 lg:border-r">
          <div className="flex border-b border-[#E7E5E0]">
            <button
              type="button"
              onClick={() => setLeftTab("chat")}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold ${
                leftTab === "chat"
                  ? "border-[#0F766E] text-[#0F766E]"
                  : "border-transparent text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Revisi AI
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("versions")}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold ${
                leftTab === "versions"
                  ? "border-[#0F766E] text-[#0F766E]"
                  : "border-transparent text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Versi ({project.versions.length})
            </button>
          </div>

          {leftTab === "chat" ? (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {project.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === "USER"
                        ? "ml-6 bg-[#F0FDFA] text-[#134E4A] border border-teal-100"
                        : "mr-4 bg-[#FAF9F5] text-[#1C1917] border border-[#E7E5E0]"
                    }`}
                  >
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wide opacity-65">
                      {msg.role === "USER" ? "Instruksi Guru" : "Asisten AI"}
                    </div>
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  </div>
                ))}
                {revising && (
                  <div className="mr-4 flex items-center gap-2 rounded-xl border border-[#E7E5E0] bg-[#FAF9F5] px-3.5 py-3 text-sm text-[#57534E]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" aria-hidden="true" />
                    AI sedang menerapkan revisi Anda...
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {error && (
                <div
                  role="alert"
                  className="mx-3 mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  {error}
                </div>
              )}

              <div className="border-t border-[#E7E5E0] p-3 space-y-2">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {QUICK_REVISIONS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setInstruction(chip)}
                      className="shrink-0 rounded-full border border-[#E7E5E0] bg-[#FAF9F5] px-2.5 py-1 text-[11px] font-medium text-[#57534E] hover:border-[#0F766E] hover:text-[#0F766E]"
                    >
                      {chip.length > 32 ? `${chip.slice(0, 32)}…` : chip}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleRevise} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <label htmlFor="revise-input" className="font-semibold text-[#57534E]">
                      Instruksi Revisi
                    </label>
                    <span
                      className={
                        instruction.trim().length > maxRevisionChars
                          ? "font-semibold text-red-600"
                          : "text-[#78716C]"
                      }
                    >
                      {instruction.trim().length.toLocaleString("id-ID")} /{" "}
                      {maxRevisionChars.toLocaleString("id-ID")} karakter
                    </span>
                  </div>
                  <textarea
                    id="revise-input"
                    rows={3}
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        (e.metaKey || e.ctrlKey) &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();
                        handleRevise();
                      }
                    }}
                    placeholder="Tulis perubahan yang diinginkan... (Ctrl+Enter untuk kirim)"
                    className={`w-full resize-none rounded-xl border bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] ${
                      instruction.trim().length > maxRevisionChars
                        ? "border-red-400 focus:border-red-500"
                        : "border-[#D6D3CB]"
                    }`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
                      {quota ? (
                        <span
                          className={`truncate rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                            quota.unlimited
                              ? "border-[#E7E5E0] bg-[#FAF9F5] text-[#57534E]"
                              : quota.remaining === 0
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          {quota.unlimited
                            ? "Kredit: ∞"
                            : `Sisa kredit: ${quota.remaining}/${quota.limit}`}
                        </span>
                      ) : (
                        <span className="truncate rounded-lg border border-[#CCFBF1] bg-[#F0FDFA] px-2.5 py-1.5 text-[11px] font-semibold text-[#0F766E]">
                          AI: {model === "auto" || !model ? "Otomatis (Auto-Fallback)" : model}
                        </span>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={
                        revising ||
                        instruction.trim().length < 4 ||
                        instruction.trim().length > maxRevisionChars ||
                        Boolean(quota && !quota.allowed)
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#115E59] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Revisi
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {project.versions.map((ver) => {
                const isActive = activeVersion?.id === ver.id;
                return (
                  <div
                    key={ver.id}
                    className={`rounded-xl border p-3 ${
                      isActive
                        ? "border-[#0F766E] bg-[#F0FDFA]"
                        : "border-[#E7E5E0] bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C1917]">
                        Versi v{ver.versionNumber}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#57534E] border border-[#E7E5E0]">
                        {ver.modelUsed}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#57534E]">
                      {ver.instruction}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="text-[11px] text-[#78716C]">
                        {new Intl.DateTimeFormat("id-ID", {
                          dateStyle: "short",
                          timeStyle: "short",
                        }).format(new Date(ver.createdAt))}
                      </span>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Aktif
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRollback(ver.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D6D3CB] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Jadikan Aktif
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Panel: Live Sandboxed Preview / Code Editor */}
        <section className="flex min-h-0 flex-1 flex-col bg-[#EDEBE4]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E0] bg-white px-3 py-2 sm:px-4">
            <div className="flex items-center gap-1 rounded-lg bg-[#F3F1EB] p-0.5">
              <button
                type="button"
                onClick={() => setRightTab("preview")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${
                  rightTab === "preview"
                    ? "bg-white text-[#1C1917] shadow-sm"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Pratinjau
              </button>
              <button
                type="button"
                onClick={() => setRightTab("code")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${
                  rightTab === "code"
                    ? "bg-white text-[#1C1917] shadow-sm"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                Kode HTML
              </button>
            </div>

            {rightTab === "preview" ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  aria-label="Tampilan Desktop"
                  title="Desktop"
                  className={`rounded-lg p-1.5 ${
                    viewport === "desktop"
                      ? "bg-[#F0FDFA] text-[#0F766E]"
                      : "text-[#78716C] hover:bg-[#F3F1EB]"
                  }`}
                >
                  <Monitor className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("tablet")}
                  aria-label="Tampilan Tablet"
                  title="Tablet (768px)"
                  className={`rounded-lg p-1.5 ${
                    viewport === "tablet"
                      ? "bg-[#F0FDFA] text-[#0F766E]"
                      : "text-[#78716C] hover:bg-[#F3F1EB]"
                  }`}
                >
                  <Tablet className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  aria-label="Tampilan HP"
                  title="HP (390px)"
                  className={`rounded-lg p-1.5 ${
                    viewport === "mobile"
                      ? "bg-[#F0FDFA] text-[#0F766E]"
                      : "text-[#78716C] hover:bg-[#F3F1EB]"
                  }`}
                >
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={savingCode}
                onClick={handleSaveManualCode}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {savingCode ? "Menyimpan..." : "Simpan sebagai Versi Baru"}
              </button>
            )}
          </div>

          {bridgeToast && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-2 bg-[#0F766E] px-4 py-1.5 text-xs font-semibold text-white"
            >
              <span>{bridgeToast}</span>
              <button
                type="button"
                onClick={() => setBridgeToast(null)}
                className="underline opacity-85 hover:opacity-100"
              >
                Tutup
              </button>
            </div>
          )}

          {rightTab === "preview" ? (
            <div className="flex flex-1 items-stretch justify-center overflow-auto p-3 sm:p-4">
              <div
                style={{ width: viewportWidth }}
                className="flex max-w-full flex-col overflow-hidden rounded-xl border border-[#D6D3CB] bg-white shadow-sm transition-all"
              >
                <iframe
                  ref={iframeRef}
                  key={activeVersion?.id}
                  title={`Pratinjau ${project.title}`}
                  sandbox="allow-scripts allow-forms allow-modals allow-popups"
                  referrerPolicy="no-referrer"
                  srcDoc={wrappedPreviewHtml}
                  className="h-full min-h-[420px] w-full flex-1 border-0 bg-white"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col p-3">
              <label htmlFor="html-code-editor" className="sr-only">
                Editor kode HTML manual
              </label>
              <textarea
                id="html-code-editor"
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                spellCheck={false}
                className="h-full min-h-[360px] w-full flex-1 resize-none rounded-xl border border-[#D6D3CB] bg-[#1C1917] p-4 font-mono text-xs leading-relaxed text-[#F5F5F4]"
              />
            </div>
          )}
        </section>
      </div>

      <ShareModal
        open={shareOpen}
        project={{
          id: project.id,
          title: project.title,
          slug: project.slug,
          status: project.status,
          isLinkActive: project.isLinkActive,
          requireStudentInfo: project.requireStudentInfo,
        }}
        onClose={() => setShareOpen(false)}
        onUpdated={(updated) => setProject((prev) => ({ ...prev, ...updated }))}
      />
    </div>
  );
}
