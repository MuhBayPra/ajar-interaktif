import { describe, expect, it } from "vitest";
import { buildSubmissionsCsv, sanitizeCsvCell } from "@/lib/csv";

describe("CSV exporter", () => {
  it("neutralizes Excel formula injection prefixes", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvCell("-10")).toBe("'-10");
    expect(sanitizeCsvCell("@cmd")).toBe("'@cmd");
  });

  it("quotes cells containing commas, quotes, or newlines", () => {
    expect(sanitizeCsvCell('Budi, "A"')).toBe('"Budi, ""A"""');
  });

  it("includes UTF-8 BOM and calculates percentage scores", () => {
    const csv = buildSubmissionsCsv([
      {
        studentName: "Siti Aminah",
        studentClass: "VII-B",
        completed: true,
        progress: 100,
        score: 80,
        maxScore: 100,
        summary: "Hebat!",
        startedAt: "2026-01-10T01:00:00Z",
        completedAt: "2026-01-10T01:15:00Z",
        updatedAt: "2026-01-10T01:15:00Z",
      },
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Nama Siswa,Kelas,Status");
    expect(csv).toContain("Siti Aminah,VII-B,Selesai,100,80,100,80,Hebat!");
  });
});
