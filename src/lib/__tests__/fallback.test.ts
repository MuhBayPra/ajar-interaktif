import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTO_FALLBACK_ORDER,
  buildFallbackChain,
  clearAllCooldowns,
  executeWithModelFallback,
  filterAndSortGoogleModels,
  getActiveCooldowns,
  isRetryableGeminiError,
  markModelCooldown,
  normalizeModelSelection,
  orderModelsByCooldown,
  pickDefaultEnabledModels,
  resolveActiveFallbackChain,
} from "@/lib/ai/models";

describe("Gemini multi-model auto-fallback", () => {
  beforeEach(() => {
    clearAllCooldowns();
  });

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

  it("filters non-text Google models and prioritizes flash-lite then helium/hydrogen then flash", () => {
    const filtered = filterAndSortGoogleModels([
      {
        name: "models/gemini-3.8-flash-tts",
        displayName: "Gemini 3.8 Flash TTS",
        supportedActions: ["generateContent"],
        outputTokenLimit: 16384,
      },
      {
        name: "models/gemini-embedding-2",
        displayName: "Gemini Embedding 2",
        supportedActions: ["embedContent"],
      },
      {
        name: "models/gemini-3.1-flash-image",
        displayName: "Nano Banana 2",
        supportedActions: ["generateContent"],
        outputTokenLimit: 16384,
      },
      {
        name: "models/gemini-tiny-low-output",
        displayName: "Tiny",
        supportedActions: ["generateContent"],
        outputTokenLimit: 1024,
      },
      {
        name: "models/gemini-3.8-flash",
        displayName: "Gemini 3.8 Flash",
        supportedActions: ["generateContent"],
        outputTokenLimit: 65536,
      },
      {
        name: "models/gemini-4-hydrogen",
        displayName: "Gemini 4 Hydrogen",
        supportedActions: ["generateContent"],
        outputTokenLimit: 65536,
      },
      {
        name: "models/gemini-3.1-flash-lite",
        displayName: "Gemini 3.1 Flash Lite",
        supportedActions: ["generateContent"],
        outputTokenLimit: 65536,
      },
      {
        name: "models/gemini-3.5-flash-lite",
        displayName: "Gemini 3.5 Flash Lite",
        supportedActions: ["generateContent"],
        outputTokenLimit: 65536,
      },
      {
        name: "models/gemini-3.1-pro",
        displayName: "Gemini 3.1 Pro",
        supportedActions: ["generateContent"],
        outputTokenLimit: 65536,
      },
    ]);

    expect(filtered.map((m) => m.id)).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-4-hydrogen",
      "gemini-3.8-flash",
      "gemini-3.1-pro",
    ]);

    const defaults = pickDefaultEnabledModels(filtered);
    expect(defaults).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-4-hydrogen",
      "gemini-3.8-flash",
    ]);
  });

  it("resolves active fallback chain from Admin custom enabled list", () => {
    const enabledJson = JSON.stringify(["gemini-helium", "gemini-3.5-flash-lite"]);
    expect(resolveActiveFallbackChain("auto", null, enabledJson)).toEqual([
      "gemini-helium",
      "gemini-3.5-flash-lite",
    ]);
    expect(resolveActiveFallbackChain("gemini-3.8-flash", null, enabledJson)).toEqual([
      "gemini-3.8-flash",
      "gemini-helium",
      "gemini-3.5-flash-lite",
    ]);
  });

  it("tracks in-memory cooldowns and moves cooled models to the end of the chain", async () => {
    const now = 1_000_000;
    markModelCooldown("gemini-3.5-flash-lite", { status: 429, message: "RESOURCE_EXHAUSTED" }, now);
    markModelCooldown("gemini-3.1-pro", { status: 429, message: "limit: 0" }, now);

    const active = getActiveCooldowns(now + 1000);
    expect(active["gemini-3.5-flash-lite"]?.until).toBe(now + 10 * 60_000);
    expect(active["gemini-3.1-pro"]?.until).toBe(now + 60 * 60_000);

    const ordered = orderModelsByCooldown(
      ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.1-pro"],
      now + 1000
    );
    expect(ordered).toEqual([
      "gemini-3.1-flash-lite",
      "gemini-3.5-flash-lite",
      "gemini-3.1-pro",
    ]);

    clearAllCooldowns();
    expect(getActiveCooldowns(now + 1000)).toEqual({});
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

  it("recovers across rate-limited models onto the next available model and records cooldown", async () => {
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
      },
      { trackCooldown: true }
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
    const cooldowns = getActiveCooldowns();
    expect(cooldowns["gemini-3.5-flash-lite"]).toBeDefined();
    expect(cooldowns["gemini-3.1-flash-lite"]).toBeDefined();
    expect(cooldowns["gemini-helium"]).toBeUndefined();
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
    ).rejects.toThrow(/Semua model Gemini yang aktif sedang padat atau kuota hariannya habis/);
    warnSpy.mockRestore();
  });
});
