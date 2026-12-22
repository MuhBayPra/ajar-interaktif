export const DEFAULT_AI_MODEL = "auto";

export const AUTO_FALLBACK_ORDER = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-helium",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-2.5-flash-lite",
] as const;

export const LEGACY_MODEL_IDS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
]);

export const AVAILABLE_AI_MODELS = [
  { id: "auto", label: "Otomatis Hemat Kuota (Auto-Fallback ~1.100/hari)" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (500/hari · Utama)" },
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite (500/hari · Cadangan Utama)" },
  { id: "gemini-helium", label: "Gemini Helium (20/hari · Kualitas Tinggi)" },
  { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (20/hari · Kualitas Tinggi)" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (20/hari · Coding Kompleks)" },
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (20/hari · Cadangan)" },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite (20/hari · Cadangan)" },
];

export const AUTO_FALLBACK_SUMMARY =
  "3.5 Flash-Lite (500) → 3.1 Flash-Lite (500) → Helium (20) → 4 Hydrogen (20) → 3.8 Flash (20) → 3.6 Flash (20) → 2.5 Flash-Lite (20)";

export function normalizeModelSelection(model?: string | null): string {
  if (!model || model === "auto" || LEGACY_MODEL_IDS.has(model)) {
    return DEFAULT_AI_MODEL;
  }
  return model;
}

export function buildFallbackChain(preferredModel?: string | null): string[] {
  const normalized = normalizeModelSelection(preferredModel);
  if (normalized === "auto") {
    return [...AUTO_FALLBACK_ORDER];
  }
  return [normalized, ...AUTO_FALLBACK_ORDER.filter((m) => m !== normalized)];
}

export function isRetryableGeminiError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }

  const record = err as {
    status?: number | string;
    statusCode?: number | string;
    code?: number | string;
    message?: string;
    error?: { code?: number | string; status?: string; message?: string };
  };

  const statusCandidates = [
    record.status,
    record.statusCode,
    record.code,
    record.error?.code,
  ]
    .filter((v) => v !== undefined && v !== null)
    .map((v) => String(v));

  const message = [
    record.message,
    record.error?.status,
    record.error?.message,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  // Explicit non-retryable auth / permission errors should fail fast
  if (
    statusCandidates.includes("401") ||
    statusCandidates.includes("403") ||
    message.includes("api_key_invalid") ||
    message.includes("api key not valid") ||
    message.includes("permission_denied") ||
    message.includes("unauthenticated")
  ) {
    return false;
  }

  if (
    statusCandidates.includes("429") ||
    statusCandidates.includes("500") ||
    statusCandidates.includes("502") ||
    statusCandidates.includes("503") ||
    statusCandidates.includes("504") ||
    statusCandidates.includes("404")
  ) {
    return true;
  }

  const retryableKeywords = [
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "overloaded",
    "unavailable",
    "not_found",
    "is not found",
    "limit: 0",
    "model not found",
    "empty_html",
  ];

  if (retryableKeywords.some((kw) => message.includes(kw))) {
    return true;
  }

  if (
    statusCandidates.includes("400") ||
    message.includes("invalid_argument")
  ) {
    return false;
  }

  return false;
}

export interface FallbackExecutionResult<T> {
  value: T;
  modelUsed: string;
  fallbackUsed: boolean;
  attemptedModels: string[];
}

export async function executeWithModelFallback<T>(
  models: string[],
  fn: (model: string) => Promise<T>
): Promise<FallbackExecutionResult<T>> {
  const attemptedModels: string[] = [];
  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    attemptedModels.push(model);

    try {
      const value = await fn(model);
      return {
        value,
        modelUsed: model,
        fallbackUsed: i > 0,
        attemptedModels,
      };
    } catch (err) {
      lastError = err;
      if (!isRetryableGeminiError(err)) {
        throw err;
      }
      const shortMsg = err instanceof Error ? err.message.slice(0, 140) : String(err);
      console.warn(
        `[AjarInteraktif AI] Model "${model}" gagal/limit, mencoba fallback berikutnya... (${shortMsg})`
      );
    }
  }

  const detail =
    lastError instanceof Error ? lastError.message.slice(0, 180) : "Kuota/rate limit tercapai";
  throw new Error(
    `Semua model Gemini gratis sedang padat atau kuota hariannya habis (dicoba: ${attemptedModels.join(" → ")}). Silakan coba beberapa saat lagi. Detail terakhir: ${detail}`
  );
}
