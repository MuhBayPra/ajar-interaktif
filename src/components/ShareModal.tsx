"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";

export interface ShareProjectData {
  id: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  isLinkActive: boolean;
  requireStudentInfo: boolean;
}

interface ShareModalProps {
  open: boolean;
  project: ShareProjectData | null;
  onClose: () => void;
  onUpdated: (updated: Partial<ShareProjectData>) => void;
}

export function ShareModal({ open, project, onClose, onUpdated }: ShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [slug, setSlug] = useState("");
  const [isLinkActive, setIsLinkActive] = useState(true);
  const [requireStudentInfo, setRequireStudentInfo] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [projectorMode, setProjectorMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && project) {
      setSlug(project.slug);
      setIsLinkActive(project.isLinkActive);
      setRequireStudentInfo(project.requireStudentInfo);
      setError("");
      setSuccessMsg("");
      setProjectorMode(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, project]);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const shareUrl = `${origin}/p/${(slug || project?.slug || "").trim()}`;

  useEffect(() => {
    if (!open || !project) return;
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 512,
      margin: 2,
      color: { dark: "#1C1917", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, project, shareUrl]);

  async function handleSavePublish(publishNow: boolean) {
    if (!project) return;
    setSaving(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          isLinkActive: publishNow ? true : isLinkActive,
          requireStudentInfo,
          status: publishNow ? "PUBLISHED" : project.status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan pengaturan link.");
        return;
      }
      setSlug(data.project.slug);
      setIsLinkActive(data.project.isLinkActive);
      setRequireStudentInfo(data.project.requireStudentInfo);
      onUpdated({
        slug: data.project.slug,
        status: data.project.status,
        isLinkActive: data.project.isLinkActive,
        requireStudentInfo: data.project.requireStudentInfo,
      });
      setSuccessMsg(
        publishNow
          ? "Media berhasil dipublikasikan! Link siap dibagikan ke siswa."
          : "Pengaturan tautan berhasil disimpan."
      );
    } catch {
      setError("Koneksi gagal. Silakan coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Gagal menyalin link otomatis. Silakan salin manual dari kotak tautan.");
    }
  }

  function handleDownloadQr() {
    if (!qrDataUrl || !project) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `qr-${slug || project.slug}.png`;
    link.click();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="share-modal-title"
      className={projectorMode ? "dialog-wide" : ""}
      onClose={() => {
        setProjectorMode(false);
        onClose();
      }}
    >
      {project && (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#E7E5E0] pb-4">
            <div>
              <h1 id="share-modal-title" className="text-lg font-bold text-[#1C1917]">
                {projectorMode ? project.title : "Publikasikan & Bagikan ke Siswa"}
              </h1>
              <p className="mt-1 text-sm text-[#57534E]">
                {projectorMode
                  ? "Arahkan kamera HP siswa ke QR Code di bawah untuk membuka materi."
                  : "Siswa dapat langsung membuka tautan tanpa perlu membuat akun."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#F3F1EB] hover:text-[#1C1917]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {projectorMode ? (
            <div className="flex flex-col items-center py-6 text-center">
              {qrDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={`QR Code untuk ${project.title}`}
                  className="h-72 w-72 rounded-2xl border border-[#E7E5E0] bg-white p-3 shadow-sm sm:h-80 sm:w-80"
                />
              )}
              <p className="mt-4 break-all font-mono text-base font-semibold text-[#0F766E]">
                {shareUrl}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setProjectorMode(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5E0] px-4 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                >
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  Kembali ke Pengaturan
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59]"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Tersalin!" : "Salin Tautan"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {error}
                </div>
              )}
              {successMsg && (
                <div
                  role="status"
                  className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-800"
                >
                  {successMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="share-slug"
                  className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
                >
                  Alamat Tautan Publik (Slug)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex flex-1 items-center rounded-xl border border-[#D6D3CB] bg-[#FAF9F5] px-3 py-2">
                    <span className="text-sm text-[#78716C] select-none shrink-0">/p/</span>
                    <input
                      id="share-slug"
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="w-full bg-transparent pl-0.5 font-mono text-sm font-medium text-[#1C1917] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D6D3CB] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#F3F1EB] shrink-0"
                  >
                    {copied ? <Check className="h-4 w-4 text-[#0F766E]" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Tersalin" : "Salin Link"}
                  </button>
                </div>
              </div>

              <fieldset className="space-y-3 rounded-xl border border-[#E7E5E0] bg-[#FAF9F5] p-4">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  Pengaturan Akses Siswa
                </legend>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isLinkActive}
                    onChange={(e) => setIsLinkActive(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0F766E]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[#1C1917]">
                      Aktifkan tautan untuk siswa
                    </span>
                    <span className="block text-xs text-[#57534E]">
                      Jika dimatikan, siswa yang membuka link akan melihat pesan tautan nonaktif.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireStudentInfo}
                    onChange={(e) => setRequireStudentInfo(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0F766E]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[#1C1917]">
                      Minta siswa mengisi Nama & Kelas
                    </span>
                    <span className="block text-xs text-[#57534E]">
                      Disarankan agar skor dan progres di Rekap Nilai dapat diidentifikasi per siswa.
                    </span>
                  </span>
                </label>
              </fieldset>

              {project.status === "PUBLISHED" && qrDataUrl && (
                <div className="flex flex-col items-center gap-4 rounded-xl border border-[#E7E5E0] p-4 sm:flex-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt={`QR Code untuk ${project.title}`}
                    className="h-28 w-28 rounded-lg border border-[#E7E5E0] bg-white p-1 shrink-0"
                  />
                  <div className="flex-1 text-center sm:text-left">
                    <div className="text-sm font-semibold text-[#1C1917]">
                      QR Code Siap Dipindai
                    </div>
                    <p className="mt-1 text-xs text-[#57534E]">
                      Tampilkan di layar proyektor kelas atau unduh sebagai gambar PNG.
                    </p>
                    <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                      <button
                        type="button"
                        onClick={() => setProjectorMode(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D6D3CB] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Mode Proyektor
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadQr}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D6D3CB] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Unduh PNG
                      </button>
                      <a
                        href={`/p/${project.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D6D3CB] px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        Buka Link
                      </a>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-[#E7E5E0] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  className="rounded-xl border border-[#D6D3CB] bg-white px-4 py-2.5 text-sm font-semibold text-[#57534E] hover:bg-[#F3F1EB]"
                >
                  Tutup
                </button>
                {project.status === "PUBLISHED" ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSavePublish(false)}
                    className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                  >
                    {saving ? "Menyimpan..." : "Simpan Pengaturan"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSavePublish(true)}
                    className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                  >
                    {saving ? "Mempublikasikan..." : "Publikasikan Sekarang"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
