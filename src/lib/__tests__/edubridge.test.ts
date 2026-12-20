import { describe, expect, it } from "vitest";
import { extractHtmlDocument, wrapInteractiveHtml } from "@/lib/sandbox/edubridge";

describe("EduBridge sandbox wrapper", () => {
  it("strips markdown code fences and surrounding prose", () => {
    const raw = `Berikut hasilnya:\n\`\`\`html\n<!DOCTYPE html><html><head></head><body><h1>Halo</h1></body></html>\n\`\`\`\nSemoga membantu.`;
    const out = extractHtmlDocument(raw);
    expect(out).toBe("<!DOCTYPE html><html><head></head><body><h1>Halo</h1></body></html>");
  });

  it("injects CSP meta tag and window.EduBridge inside <head>", () => {
    const raw = `<!DOCTYPE html><html lang="id"><head><title>Uji</title></head><body><script>console.log(1)</script></body></html>`;
    const wrapped = wrapInteractiveHtml(raw, { title: "Uji" });
    expect(wrapped).toContain('http-equiv="Content-Security-Policy"');
    expect(wrapped).toContain("window.EduBridge");
    expect(wrapped).toContain("ajar-edubridge");
    expect(wrapped.indexOf("window.EduBridge")).toBeLessThan(wrapped.indexOf("console.log(1)"));
  });

  it("wraps bare HTML fragment into a full HTML5 document with EduBridge", () => {
    const wrapped = wrapInteractiveHtml("<div><h1>Simulasi</h1></div>", {
      title: "Simulasi IPA",
    });
    expect(wrapped).toContain("<!DOCTYPE html>");
    expect(wrapped).toContain("<title>Simulasi IPA</title>");
    expect(wrapped).toContain("window.EduBridge");
    expect(wrapped).toContain("<h1>Simulasi</h1>");
  });
});
