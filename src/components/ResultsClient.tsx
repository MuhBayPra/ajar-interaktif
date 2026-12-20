"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Search,
} from "lucide-react";

export interface SubmissionItem {
  id: string;
  studentName: string;
  studentClass: string | null;
  score: number | null;
  maxScore: number | null;
  progress: number;
  completed: boolean;
  summary: string | null;
  detailsJson: string | null;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
}

interface ResultsClientProps {
  project: {
    id: string;
    title: string;
    slug: string;
    subject: string | null;
    gradeLevel: string | null;
    viewCount: number;
  };
  initialSubmissions: SubmissionItem[];
}

function formatDateId(iso: string | null) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

export function ResultsClient({ project, initialSubmissions }: ResultsClientProps) {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const classes = Array.from(
    new Set(
      initialSubmissions
        .map((s) => s.studentClass?.trim())
        .filter((c): c is string => Boolean(c))
    )
  ).sort();

  const filtered = initialSubmissions.filter((s) => {
    const matchClass = !classFilter || (s.studentClass || "").trim() === classFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.studentName.toLowerCase().includes(q) ||
      (s.studentClass || "").toLowerCase().includes(q);
    return matchClass && matchSearch;
  });

  const scored = filtered.filter(
    (s) => s.score !== null && s.maxScore !== null && s.maxScore > 0
  );
  const pctValues = scored.map((s) => ((s.score ?? 0) / (s.maxScore || 1)) * 100);
  const avgScorePct =
    pctValues.length > 0
      ? Math.round(pctValues.reduce((a, b) => a + b, 0) / pctValues.length)
      : null;
  const highestScorePct = pctValues.length > 0 ? Math.round(Math.max(...pctValues)) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#57534E] hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke Dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Rekap Nilai: {project.title}
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            {[project.subject, project.gradeLevel].filter(Boolean).join(" · ") || "Umum"} ·{" "}
            <span className="font-mono text-xs">/p/{project.slug}</span> · {project.viewCount} kali
            dibuka
          </p>
        </div>

        <a
          href={`/api/projects/${project.id}/results/export`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Unduh CSV (Excel)
        </a>
      </div>

      {/* KPIs */}
      <section aria-label="Statistik nilai siswa" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Total Siswa
          </div>
          <div className="mt-2 text-3xl font-bold text-[#1C1917]">{filtered.length}</div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Selesai
          </div>
          <div className="mt-2 text-3xl font-bold text-[#0F766E]">
            {filtered.filter((s) => s.completed).length}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Rata-rata Skor
          </div>
          <div className="mt-2 text-3xl font-bold text-[#1C1917]">
            {avgScorePct !== null ? `${avgScorePct}%` : "-"}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Skor Tertinggi
          </div>
          <div className="mt-2 text-3xl font-bold text-[#D97706]">
            {highestScorePct !== null ? `${highestScorePct}%` : "-"}
          </div>
        </div>
      </section>

      {/* Filters */}
      <search className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="results-search" className="sr-only">
            Cari nama siswa
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
            aria-hidden="true"
          />
          <input
            id="results-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa atau kelas..."
            className="w-full rounded-xl border border-[#D6D3CB] bg-white py-2.5 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E]"
          />
        </div>
        {classes.length > 0 && (
          <div>
            <label htmlFor="results-class-filter" className="sr-only">
              Filter kelas
            </label>
            <select
              id="results-class-filter"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] sm:w-48"
            >
              <option value="">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </search>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6D3CB] bg-white p-12 text-center">
          <h2 className="text-base font-bold text-[#1C1917]">Belum ada data siswa</h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Bagikan tautan <span className="font-mono">/p/{project.slug}</span> ke siswa Anda. Begitu
            siswa mulai mengerjakan, progres dan skor akan muncul otomatis di sini.
          </p>
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="results-table-caption"
          className="data-table-wrapper"
        >
          <table className="data-table data-table-stacked">
            <caption id="results-table-caption" className="sr-only">
              Daftar progres dan skor siswa untuk {project.title}
            </caption>
            <thead>
              <tr>
                <th>Nama Siswa</th>
                <th>Kelas</th>
                <th>Status</th>
                <th>Progres</th>
                <th>Skor</th>
                <th>Waktu</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const isExpanded = expandedId === s.id;
                const pct =
                  s.score !== null && s.maxScore !== null && s.maxScore > 0
                    ? Math.round((s.score / s.maxScore) * 100)
                    : null;
                return (
                  <FragmentRow
                    key={s.id}
                    submission={s}
                    pct={pct}
                    isExpanded={isExpanded}
                    onToggle={() => setExpandedId(isExpanded ? null : s.id)}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FragmentRow({
  submission: s,
  pct,
  isExpanded,
  onToggle,
}: {
  submission: SubmissionItem;
  pct: number | null;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr>
        <th scope="row">{s.studentName}</th>
        <td data-label="Kelas">{s.studentClass || "-"}</td>
        <td data-label="Status">
          {s.completed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#0F766E]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Selesai
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Berlangsung
            </span>
          )}
        </td>
        <td data-label="Progres">
          <div className="flex items-center gap-2">
            <div className="h-2 w-20 overflow-hidden rounded-full bg-[#E7E5E0]">
              <div
                className="h-full rounded-full bg-[#0F766E]"
                style={{ width: `${Math.min(100, Math.max(0, s.progress))}%` }}
              />
            </div>
            <span className="text-xs font-medium text-[#57534E]">{s.progress}%</span>
          </div>
        </td>
        <td data-label="Skor">
          {s.score !== null && s.maxScore !== null ? (
            <span className="font-semibold text-[#1C1917]">
              {s.score} / {s.maxScore}
              {pct !== null && (
                <span className="ml-1.5 text-xs font-normal text-[#78716C]">({pct}%)</span>
              )}
            </span>
          ) : (
            <span className="text-[#78716C]">-</span>
          )}
        </td>
        <td data-label="Waktu" className="text-xs text-[#57534E] whitespace-nowrap">
          {formatDateId(s.completedAt || s.updatedAt)}
        </td>
        <td data-label="Detail">
          {(s.summary || s.detailsJson) ? (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={isExpanded}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D6D3CB] px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
            >
              {isExpanded ? "Tutup" : "Lihat"}
              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="text-xs text-[#A8A29E]">-</span>
          )}
        </td>
      </tr>
      {isExpanded && (
        <tr>
          <td colSpan={7} className="bg-[#FAF9F5] px-4 py-3 text-xs text-[#57534E]">
            {s.summary && (
              <p className="mb-1.5">
                <strong className="text-[#1C1917]">Ringkasan:</strong> {s.summary}
              </p>
            )}
            {s.detailsJson && (
              <pre className="overflow-x-auto rounded-lg border border-[#E7E5E0] bg-white p-2.5 font-mono text-[11px] text-[#1C1917]">
                {s.detailsJson}
              </pre>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
