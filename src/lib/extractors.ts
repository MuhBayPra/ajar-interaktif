import JSZip from "jszip";
import mammoth from "mammoth";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_EXTRACTED_CHARS = 60_000;

export interface ExtractionResult {
  text: string;
  fileType: "pdf" | "docx" | "pptx" | "txt";
  charCount: number;
  wordCount: number;
  truncated: boolean;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function normalizeExtractedText(raw: string): {
  text: string;
  charCount: number;
  wordCount: number;
  truncated: boolean;
} {
  const cleaned = raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const truncated = cleaned.length > MAX_EXTRACTED_CHARS;
  const text = truncated ? cleaned.slice(0, MAX_EXTRACTED_CHARS).trim() : cleaned;
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;

  return {
    text,
    charCount: text.length,
    wordCount: words,
    truncated,
  };
}

export async function extractPptxText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const slideEntries = Object.keys(zip.files)
    .map((name) => {
      const match = name.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
      return match ? { name, num: Number(match[1]) } : null;
    })
    .filter((entry): entry is { name: string; num: number } => entry !== null)
    .sort((a, b) => a.num - b.num);

  if (slideEntries.length === 0) {
    throw new Error("File PPTX tidak memiliki konten slide yang dapat dibaca.");
  }

  const sections: string[] = [];
  for (const slide of slideEntries) {
    const xml = await zip.files[slide.name].async("string");
    // Preserve paragraph breaks between <a:p> blocks and extract <a:t> text runs
    const paragraphs = xml.split(/<\/a:p>/i);
    const lines: string[] = [];
    for (const p of paragraphs) {
      const matches = [...p.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/gi)];
      const line = matches.map((m) => decodeXmlEntities(m[1])).join("").trim();
      if (line) lines.push(line);
    }
    if (lines.length > 0) {
      sections.push(`--- Slide ${slide.num} ---\n${lines.join("\n")}`);
    }
  }

  return sections.join("\n\n");
}

export async function extractDocxText(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer });
  return result.value || "";
}

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const { extractText } = await import("unpdf");
  const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
  if (Array.isArray(text)) {
    return text.join("\n\n");
  }
  return text || "";
}

function detectFileType(
  fileName: string,
  mimeType?: string
): "pdf" | "docx" | "pptx" | "txt" {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") return "pdf";
  if (
    lower.endsWith(".docx") ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (
    lower.endsWith(".pptx") ||
    mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  ) {
    return "pptx";
  }
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    mimeType === "text/plain" ||
    mimeType === "text/markdown"
  ) {
    return "txt";
  }
  throw new Error(
    "Format file tidak didukung. Gunakan file PDF (.pdf), Word (.docx), PowerPoint (.pptx), atau teks (.txt / .md)."
  );
}

export async function extractDocumentText(
  buffer: Buffer,
  fileName: string,
  mimeType?: string
): Promise<ExtractionResult> {
  if (buffer.byteLength === 0) {
    throw new Error("File kosong tidak dapat diproses.");
  }
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran file maksimal 10 MB.");
  }

  const fileType = detectFileType(fileName, mimeType);
  let rawText = "";

  if (fileType === "txt") {
    rawText = buffer.toString("utf-8");
  } else if (fileType === "docx") {
    rawText = await extractDocxText(buffer);
  } else if (fileType === "pptx") {
    rawText = await extractPptxText(buffer);
  } else if (fileType === "pdf") {
    rawText = await extractPdfText(buffer);
  }

  const normalized = normalizeExtractedText(rawText);
  if (!normalized.text) {
    throw new Error(
      "Tidak ada teks yang berhasil diekstrak dari file tersebut. Jika file PDF berupa hasil scan gambar, silakan tempel teks materi secara manual."
    );
  }

  return {
    fileType,
    ...normalized,
  };
}
