import { describe, expect, it, vi } from "vitest";
import {
  AUTO_FALLBACK_ORDER,
  buildFallbackChain,
  executeWithModelFallback,
  isRetryableGeminiError,
  normalizeModelSelection,
} from "@/lib/ai/models";

describe("Gemini multi-model auto-fallback", () => {
  it("normalizes legacy model IDs to auto", () => {
    expect(normalizeModelSelection("gemini-2.5-flash")).toBe("auto");
    expect(normalizeModelSelection("gemini-2.5-pro")).toBe("auto");
    expect(normalizeModelSelection("gemini-2.0-flash")).toBe("auto");
    expect(normalizeModelSelection(undefined)).toBe("auto");
    expect(normalizeModelSelection("gemini-3.8-flash")).toBe("gemini-3.8-flash");
  });

  it("builds fallback chain with preferred model first and no duplicates", () => {
    expect(buildFallbackChain("auto")).toEqual([...AUTO_FALLBACK_ORDER]);
    expect(buildFallbackChain("gemini-2.5-flash")).toEqual([...AUTO_FALLBACK_ORDER]);

    const custom = buildFallbackChain("gemini-3.8-flash");
    expect(custom[0]).toBe("gemini-3.8-flash");
    expect(custom.length).toBe(AUTO_FALLBACK_ORDER.length);
    expect(new Set(custom).size).toBe(custom.length);
  });

  it("classifies retryable quota/availability errors vs non-retryable auth errors", () => {
    expect(isRetryableGeminiError({ status: 429, message: "RESOURCE_EXHAUSTED" })).toBe(true);
    expect(isRetryableGeminiError({ status: 503, message: "Model overloaded" })).toBe(true);
    expect(isRetryableGeminiError({ status: 404, message: "model is not found" })).toBe(true);
    expect(isRetryableGeminiError(new Error("EMPTY_HTML: empty output"))).toBe(true);

    expect(isRetryableGeminiError({ status: 401, message: "API_KEY_INVALID" })).toBe(false);
    expect(isRetryableGeminiError({ status: 403, message: "PERMISSION_DENIED" })).toBe(false);
    expect(isRetryableGeminiError({ status: 400, message: "INVALID_ARGUMENT" })).toBe(false);
  });

  it("recovers across rate-limited models onto the next available model", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await executeWithModelFallback(
      ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-helium"],
      async (model) => {
        if (model !== "gemini-helium") {
          const err = new Error("429 RESOURCE_EXHAUSTED") as Error & { status: number };
          err.status = 429;
          throw err;
        }
        return "<html>ok</html>";
      }
    );
    warnSpy.mockRestore();

    expect(result.value).toBe("<html>ok</html>");
    expect(result.modelUsed).toBe("gemini-helium");
    expect(result.fallbackUsed).toBe(true);
    expect(result.attemptedModels).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-helium",
    ]);
  });

  it("fails fast on non-retryable API key error", async () => {
    const fn = vi.fn(async () => {
      const err = new Error("API key not valid") as Error & { status: number };
      err.status = 401;
      throw err;
    });

    await expect(
      executeWithModelFallback(["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"], fn)
    ).rejects.toThrow(/API key not valid/);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("throws clear Indonesian error when all fallback models fail", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(
      executeWithModelFallback(["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"], async () => {
        const err = new Error("Quota exceeded") as Error & { status: number };
        err.status = 429;
        throw err;
      })
    ).rejects.toThrow(/Semua model Gemini gratis sedang padat atau kuota hariannya habis/);
    warnSpy.mockRestore();
  });
});
