import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { extractDocumentText, MAX_UPLOAD_BYTES } from "@/lib/extractors";

describe("extractDocumentText", () => {
  it("extracts TXT and normalizes excessive blank lines", async () => {
    const buf = Buffer.from("RPP IPA Kelas 7\n\n\n\nFotosintesis membutuhkan cahaya.", "utf-8");
    const res = await extractDocumentText(buf, "materi.txt", "text/plain");
    expect(res.fileType).toBe("txt");
    expect(res.text).toBe("RPP IPA Kelas 7\n\nFotosintesis membutuhkan cahaya.");
    expect(res.wordCount).toBe(7);
    expect(res.truncated).toBe(false);
  });

  it("extracts PPTX slides in numeric order and decodes XML entities", async () => {
    const zip = new JSZip();
    zip.file(
      "ppt/slides/slide2.xml",
      `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>Kuis &amp; Evaluasi</a:t></a:r></a:p></p:sld>`
    );
    zip.file(
      "ppt/slides/slide1.xml",
      `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>Judul: Energi</a:t></a:r></a:p></p:sld>`
    );
    const buf = await zip.generateAsync({ type: "nodebuffer" });
    const res = await extractDocumentText(buf, "slide.pptx");
    expect(res.fileType).toBe("pptx");
    expect(res.text.indexOf("Slide 1")).toBeLessThan(res.text.indexOf("Slide 2"));
    expect(res.text).toContain("Judul: Energi");
    expect(res.text).toContain("Kuis & Evaluasi");
  });

  it("rejects empty buffers and oversized files", async () => {
    await expect(extractDocumentText(Buffer.alloc(0), "kosong.txt")).rejects.toThrow();
    await expect(
      extractDocumentText(Buffer.alloc(MAX_UPLOAD_BYTES + 1, 65), "besar.txt")
    ).rejects.toThrow(/10 MB/);
  });

  it("rejects unsupported file extensions", async () => {
    await expect(
      extractDocumentText(Buffer.from("data"), "gambar.png", "image/png")
    ).rejects.toThrow(/tidak didukung/);
  });
});
