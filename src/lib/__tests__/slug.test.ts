import { describe, expect, it } from "vitest";
import { generateProjectSlug, isValidSlug, slugifyTitle } from "@/lib/slug";

describe("slug utilities", () => {
  it("slugifies Indonesian titles cleanly", () => {
    expect(slugifyTitle("Simulasi Fotosintesis & Kuis Kelas 7!")).toBe(
      "simulasi-fotosintesis-kuis-kelas-7"
    );
  });

  it("generates unique valid slugs", () => {
    const a = generateProjectSlug("Materi IPA");
    const b = generateProjectSlug("Materi IPA");
    expect(isValidSlug(a)).toBe(true);
    expect(isValidSlug(b)).toBe(true);
    expect(a).not.toBe(b);
  });

  it("validates slug rules strictly", () => {
    expect(isValidSlug("fotosintesis-7a")).toBe(true);
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("Huruf-Besar")).toBe(false);
    expect(isValidSlug("-bad-start")).toBe(false);
    expect(isValidSlug("ada spasi")).toBe(false);
  });
});
