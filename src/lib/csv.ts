export interface SubmissionCsvRow {
  studentName: string;
  studentClass: string | null;
  completed: boolean;
  progress: number;
  score: number | null;
  maxScore: number | null;
  summary: string | null;
  startedAt: Date | string;
  completedAt: Date | string | null;
  updatedAt: Date | string;
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const neutralized = FORMULA_PREFIX.test(str) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  if (/[",\n\r]/.test(escaped)) {
    return `"${escaped}"`;
  }
  return escaped;
}

function formatDateId(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export function buildSubmissionsCsv(rows: SubmissionCsvRow[]): string {
  const headers = [
    "Nama Siswa",
    "Kelas",
    "Status",
    "Progres (%)",
    "Skor",
    "Skor Maksimal",
    "Persentase Nilai (%)",
    "Ringkasan",
    "Waktu Mulai",
    "Waktu Selesai",
  ];

  const lines: string[] = [headers.map(sanitizeCsvCell).join(",")];

  for (const row of rows) {
    const pct =
      row.score !== null && row.maxScore !== null && row.maxScore > 0
        ? Math.round((row.score / row.maxScore) * 1000) / 10
        : "";
    lines.push(
      [
        row.studentName,
        row.studentClass ?? "",
        row.completed ? "Selesai" : "Berlangsung",
        row.progress,
        row.score ?? "",
        row.maxScore ?? "",
        pct,
        row.summary ?? "",
        formatDateId(row.startedAt),
        formatDateId(row.completedAt ?? (row.completed ? row.updatedAt : null)),
      ]
        .map(sanitizeCsvCell)
        .join(",")
    );
  }

  // Add UTF-8 BOM so Indonesian Microsoft Excel opens columns and diacritics cleanly
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
