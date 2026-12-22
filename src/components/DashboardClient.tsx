"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  BarChart3,
  Check,
  Copy,
  Globe,
  Link2Off,
  PencilRuler,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ShareModal, type ShareProjectData } from "@/components/ShareModal";

export interface DashboardProjectItem {
  id: string;
  title: string;
  slug: string;
  subject: string | null;
  gradeLevel: string | null;
  interactiveType: string | null;
  status: "DRAFT" | "PUBLISHED";
  isLinkActive: boolean;
  requireStudentInfo: boolean;
  latestVersionNumber: number;
  viewCount: number;
  submissionCount: number;
  completedCount: number;
  avgScorePct: number | null;
  updatedAt: string;
}

interface QuotaInfo {
  usedToday: number;
  dailyLimit: number;
  remaining: number;
  period?: "DAILY" | "TOTAL";
  unlimited: boolean;
}

interface DashboardClientProps {
  userName: string;
  initialProjects: DashboardProjectItem[];
  quota: QuotaInfo;
}

export function DashboardClient({
  userName,
  initialProjects,
  quota,
}: DashboardClientProps) {
  const [projects, setProjects] = useState(initialProjects);
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareProject, setShareProject] = useState<ShareProjectData | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DashboardProjectItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      (p.subject || "").toLowerCase().includes(q) ||
      (p.gradeLevel || "").toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q)
    );
  });

  const activeLinksCount = projects.filter(
    (p) => p.status === "PUBLISHED" && p.isLinkActive
  ).length;
  const totalSessions = projects.reduce((sum, p) => sum + p.submissionCount, 0);

  async function handleCopyLink(project: DashboardProjectItem) {
    const url = `${window.location.origin}/p/${project.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(project.id);
      setStatusMessage(`Tautan "${project.title}" disalin.`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setStatusMessage("Gagal menyalin tautan otomatis.");
    }
  }

  async function handleToggleActive(project: DashboardProjectItem) {
    const nextActive = !project.isLinkActive;
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isLinkActive: nextActive }),
    });
    if (res.ok) {
      setProjects((prev) =>
        prev.map((item) =>
          item.id === project.id ? { ...item, isLinkActive: nextActive } : item
        )
      );
      setStatusMessage(
        nextActive
          ? `Link "${project.title}" diaktifkan.`
          : `Link "${project.title}" dinonaktifkan.`
      );
    }
  }

  function openDeleteConfirm(project: DashboardProjectItem) {
    setDeleteTarget(project);
    deleteDialogRef.current?.showModal();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProjects((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        setStatusMessage(`Media "${deleteTarget.title}" berhasil dihapus.`);
        deleteDialogRef.current?.close();
        setDeleteTarget(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Halo, {userName}
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Kelola media pembelajaran interaktif, tautan kelas, dan rekap skor siswa Anda.
          </p>
        </div>
        <Link
          href="/studio/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Media Interaktif Baru
        </Link>
      </div>

      {/* KPI Strip */}
      <section aria-label="Ringkasan statistik" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Total Media
          </div>
          <div className="mt-2 text-3xl font-bold text-[#1C1917]">{projects.length}</div>
          <div className="mt-1 text-xs text-[#57534E]">Draf &amp; dipublikasikan</div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Link Aktif
          </div>
          <div className="mt-2 text-3xl font-bold text-[#0F766E]">{activeLinksCount}</div>
          <div className="mt-1 text-xs text-[#57534E]">Siap diakses siswa</div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Total Sesi Siswa
          </div>
          <div className="mt-2 text-3xl font-bold text-[#1C1917]">{totalSessions}</div>
          <div className="mt-1 text-xs text-[#57534E]">Tercatat lewat EduBridge</div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            {quota.period === "TOTAL" ? "Kredit AI Akun" : "Kredit AI Hari Ini"}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#D97706]">
            {quota.unlimited ? "∞" : `${quota.usedToday}/${quota.dailyLimit}`}
          </div>
          <div className="mt-1 text-xs text-[#57534E]">
            {quota.unlimited
              ? "Admin (Tanpa Batas)"
              : `Sisa ${quota.remaining} kredit ${quota.period === "TOTAL" ? "total" : "hari ini"}`}
          </div>
        </div>
      </section>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-800"
        >
          {statusMessage}
        </div>
      )}

      {/* Search bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-[#1C1917]">Koleksi Media Pembelajaran</h2>
        {projects.length > 0 && (
          <search className="relative w-full sm:w-80">
            <label htmlFor="project-search" className="sr-only">
              Cari media pembelajaran
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
              aria-hidden="true"
            />
            <input
              id="project-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, mapel, atau jenjang..."
              className="w-full rounded-xl border border-[#D6D3CB] bg-white py-2 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E]"
            />
          </search>
        )}
      </div>

      {/* Empty state or list */}
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6D3CB] bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E]">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-[#1C1917]">
            Belum ada media pembelajaran
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#57534E]">
            Mulai dengan mengunggah RPP/materi (PDF, DOCX, PPTX, TXT) atau tempel teks, lalu susun
            prompt agar AI membangun web interaktif pertama Anda.
          </p>
          <Link
            href="/studio/new"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Buat Media Pertama
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-10 text-center text-sm text-[#57534E]">
          Tidak ada media yang cocok dengan pencarian &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((project) => {
            const live = project.status === "PUBLISHED" && project.isLinkActive;
            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E7E5E0] bg-white p-5 transition-shadow hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            live
                              ? "bg-[#F0FDFA] text-[#0F766E]"
                              : project.status === "PUBLISHED"
                              ? "bg-red-50 text-red-700"
                              : "bg-[#F3F1EB] text-[#57534E]"
                          }`}
                        >
                          {live ? (
                            <Globe className="h-3 w-3" aria-hidden="true" />
                          ) : project.status === "PUBLISHED" ? (
                            <Link2Off className="h-3 w-3" aria-hidden="true" />
                          ) : null}
                          {live
                            ? "Aktif"
                            : project.status === "PUBLISHED"
                            ? "Link Nonaktif"
                            : "Draf"}
                        </span>
                        {project.latestVersionNumber > 0 && (
                          <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 text-xs font-semibold text-[#B45309]">
                            v{project.latestVersionNumber}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 truncate text-lg font-bold text-[#1C1917]">
                        {project.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#78716C]">
                        {[project.subject, project.gradeLevel].filter(Boolean).join(" · ") ||
                          "Umum"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openDeleteConfirm(project)}
                      aria-label={`Hapus ${project.title}`}
                      className="rounded-lg p-2 text-[#78716C] hover:bg-red-50 hover:text-red-600"
                      title="Hapus media"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-4 border-y border-[#F3F1EB] py-3 text-xs text-[#57534E]">
                    <span>
                      <strong className="text-[#1C1917]">{project.submissionCount}</strong> siswa
                    </span>
                    <span>
                      <strong className="text-[#1C1917]">{project.completedCount}</strong> selesai
                    </span>
                    <span>
                      Rata-rata:{" "}
                      <strong className="text-[#1C1917]">
                        {project.avgScorePct !== null ? `${project.avgScorePct}%` : "-"}
                      </strong>
                    </span>
                    <span>
                      <strong className="text-[#1C1917]">{project.viewCount}</strong> dibuka
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/studio/${project.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
                  >
                    <PencilRuler className="h-3.5 w-3.5" aria-hidden="true" />
                    Buka Studio
                  </Link>

                  <Link
                    href={`/dashboard/projects/${project.id}/results`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                  >
                    <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Rekap Nilai
                  </Link>

                  <button
                    type="button"
                    onClick={() =>
                      setShareProject({
                        id: project.id,
                        title: project.title,
                        slug: project.slug,
                        status: project.status,
                        isLinkActive: project.isLinkActive,
                        requireStudentInfo: project.requireStudentInfo,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    Bagikan &amp; QR
                  </button>

                  {project.status === "PUBLISHED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopyLink(project)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E7E5E0] bg-[#FAF9F5] px-2.5 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                        title="Salin link siswa"
                      >
                        {copiedId === project.id ? (
                          <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === project.id ? "Tersalin" : "Salin"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(project)}
                        className="ml-auto text-xs font-semibold text-[#57534E] hover:text-[#0F766E]"
                      >
                        {project.isLinkActive ? "Nonaktifkan Link" : "Aktifkan Link"}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ShareModal
        open={Boolean(shareProject)}
        project={shareProject}
        onClose={() => setShareProject(null)}
        onUpdated={(updated) => {
          if (!shareProject) return;
          setProjects((prev) =>
            prev.map((item) =>
              item.id === shareProject.id ? { ...item, ...updated } : item
            )
          );
          setShareProject((prev) => (prev ? { ...prev, ...updated } : null));
        }}
      />

      {/* Native accessible delete confirmation modal */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-dialog-title"
        onClose={() => setDeleteTarget(null)}
      >
        <div className="p-6">
          <h1 id="delete-dialog-title" className="text-lg font-bold text-[#1C1917]">
            Hapus Media Pembelajaran?
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Media <strong>{deleteTarget?.title}</strong> beserta seluruh riwayat versi dan rekap
            nilai siswa akan dihapus permanen.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => deleteDialogRef.current?.close()}
              className="rounded-xl border border-[#D6D3CB] bg-white px-4 py-2 text-sm font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDelete}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {deleting ? "Menghapus..." : "Hapus Permanen"}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
