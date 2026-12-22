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

export interface SyncedAiModel {
  id: string;
  displayName: string;
  description?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
}

export const DEFAULT_SYNCED_MODELS: SyncedAiModel[] = [
  { id: "gemini-3.5-flash-lite", displayName: "Gemini 3.5 Flash-Lite", inputTokenLimit: 1048576, outputTokenLimit: 65536 },
  { id: "gemini-3.1-flash-lite", displayName: "Gemini 3.1 Flash-Lite", inputTokenLimit: 1048576, outputTokenLimit: 65536 },
  { id: "gemini-helium", displayName: "Gemini Helium", inputTokenLimit: 1048576, outputTokenLimit: 65536 },
  { id: "gemini-4-hydrogen", displayName: "Gemini 4 Hydrogen", inputTokenLimit: 1048576, outputTokenLimit: 65536 },
  { id: "gemini-3.8-flash", displayName: "Gemini 3.8 Flash", inputTokenLimit: 1048576, outputTokenLimit: 65536 },
  { id: "gemini-3.6-flash", displayName: "Gemini 3.6 Flash", inputTokenLimit: 1048576, outputTokenLimit: 65536 },
  { id: "gemini-2.5-flash-lite", displayName: "Gemini 2.5 Flash-Lite", inputTokenLimit: 1048576, outputTokenLimit: 65536 },
];

export const AVAILABLE_AI_MODELS = [
  { id: "auto", label: "Otomatis Hemat Kuota (Auto-Fallback)" },
  ...DEFAULT_SYNCED_MODELS.map((m) => ({ id: m.id, label: m.displayName })),
];

export const AUTO_FALLBACK_SUMMARY =
  "3.5 Flash-Lite → 3.1 Flash-Lite → Helium → 4 Hydrogen → 3.8 Flash → 3.6 Flash → 2.5 Flash-Lite";

const EXCLUDED_MODEL_PATTERNS =
  /(tts|image|imagen|veo|lyria|embedding|aqa|bison|robotics|computer-use|transcribe|live|duplex|decision|deep-research|nano-banana|genie|omni|audio|vision-001|gecko|learnlm)/i;

const LIKELY_PAID_ONLY_PATTERNS = /(carbon|argon|neon|\bpro\b|-pro$|gemini-2\.0-flash)/i;

function extractVersionScore(id: string): number {
  const m = id.match(/(\d+)(?:\.(\d+))?/);
  if (!m) return 0;
  return Number(m[1]) * 100 + Number(m[2] || 0);
}

function modelPriorityRank(id: string): number {
  const lower = id.toLowerCase();
  if (lower.includes("flash-lite")) return 1;
  if (lower.includes("helium") || lower.includes("hydrogen")) return 2;
  if (lower.includes("flash")) return 3;
  return 4;
}

export interface RawGoogleModel {
  name?: string;
  displayName?: string;
  description?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  supportedActions?: string[];
}

export function filterAndSortGoogleModels(rawModels: RawGoogleModel[]): SyncedAiModel[] {
  const byId = new Map<string, SyncedAiModel>();

  for (const m of rawModels) {
    const rawName = (m.name || "").trim();
    if (!rawName) continue;
    const id = rawName.replace(/^models\//, "");

    if (!id.toLowerCase().startsWith("gemini-")) continue;
    if (EXCLUDED_MODEL_PATTERNS.test(id)) continue;

    if (Array.isArray(m.supportedActions) && m.supportedActions.length > 0) {
      const supportsGenerate = m.supportedActions.some(
        (act) => act.toLowerCase() === "generatecontent"
      );
      if (!supportsGenerate) continue;
    }

    if (typeof m.outputTokenLimit === "number" && m.outputTokenLimit < 4096) {
      continue;
    }

    if (!byId.has(id)) {
      byId.set(id, {
        id,
        displayName: (m.displayName || id).trim(),
        description: m.description ? m.description.slice(0, 200) : undefined,
        inputTokenLimit: typeof m.inputTokenLimit === "number" ? m.inputTokenLimit : undefined,
        outputTokenLimit: typeof m.outputTokenLimit === "number" ? m.outputTokenLimit : undefined,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    const rankDiff = modelPriorityRank(a.id) - modelPriorityRank(b.id);
    if (rankDiff !== 0) return rankDiff;
    const verDiff = extractVersionScore(b.id) - extractVersionScore(a.id);
    if (verDiff !== 0) return verDiff;
    return a.id.localeCompare(b.id);
  });
}

export function pickDefaultEnabledModels(models: SyncedAiModel[]): string[] {
  const freeFriendly = models
    .filter((m) => !LIKELY_PAID_ONLY_PATTERNS.test(m.id))
    .map((m) => m.id);
  return freeFriendly.length > 0 ? freeFriendly : models.map((m) => m.id);
}

export function parseSyncedModels(json?: string | null): SyncedAiModel[] {
  if (!json) return DEFAULT_SYNCED_MODELS;
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (item): item is SyncedAiModel =>
          Boolean(item && typeof item.id === "string" && typeof item.displayName === "string")
      );
    }
  } catch {
    // fallback to default list
  }
  return DEFAULT_SYNCED_MODELS;
}

export function parseEnabledFallbackModels(json?: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === "string" && id.trim().length > 0);
    }
  } catch {
    // fallback empty
  }
  return [];
}

export function normalizeModelSelection(
  model?: string | null,
  availableIds?: string[]
): string {
  if (!model || model === "auto" || LEGACY_MODEL_IDS.has(model)) {
    return DEFAULT_AI_MODEL;
  }
  if (availableIds && availableIds.length > 0 && !availableIds.includes(model)) {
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

export function resolveActiveFallbackChain(
  preferredModel?: string | null,
  syncedModelsJson?: string | null,
  enabledFallbackModelsJson?: string | null
): string[] {
  const enabled = parseEnabledFallbackModels(enabledFallbackModelsJson);
  const synced = parseSyncedModels(syncedModelsJson).map((m) => m.id);
  const basePool =
    enabled.length > 0 ? enabled : synced.length > 0 ? synced : [...AUTO_FALLBACK_ORDER];

  const normalized = normalizeModelSelection(preferredModel);
  if (normalized === "auto") {
    return basePool;
  }
  return [normalized, ...basePool.filter((m) => m !== normalized)];
}

// ============================================================================
// In-Memory Model Cooldown Registry (skips 0-quota / rate-limited models fast)
// ============================================================================

export interface ModelCooldownEntry {
  until: number;
  reason: string;
}

const globalForCooldown = globalThis as unknown as {
  __ajarModelCooldowns?: Map<string, ModelCooldownEntry>;
};

function getCooldownMap(): Map<string, ModelCooldownEntry> {
  if (!globalForCooldown.__ajarModelCooldowns) {
    globalForCooldown.__ajarModelCooldowns = new Map();
  }
  return globalForCooldown.__ajarModelCooldowns;
}

export function markModelCooldown(model: string, err: unknown, now = Date.now()): void {
  const record = (err && typeof err === "object" ? err : {}) as {
    status?: number | string;
    code?: number | string;
    message?: string;
    error?: { code?: number | string; message?: string };
  };
  const status = String(record.status ?? record.code ?? record.error?.code ?? "");
  const msg = [record.message, record.error?.message].filter(Boolean).join(" ").toLowerCase();

  let durationMs = 10 * 60_000; // default 10 min for 429/quota
  let reason = "Rate limit / kuota penuh (429)";

  if (msg.includes("limit: 0") || status === "404" || msg.includes("not_found") || msg.includes("is not found")) {
    durationMs = 60 * 60_000; // 60 min for 0-quota / unavailable models
    reason = "Kuota 0 / model tidak tersedia";
  } else if (status === "503" || msg.includes("overloaded") || msg.includes("unavailable")) {
    durationMs = 2 * 60_000; // 2 min for transient overload
    reason = "Server model sibuk (503)";
  }

  getCooldownMap().set(model, { until: now + durationMs, reason });
}

export function getActiveCooldowns(now = Date.now()): Record<string, ModelCooldownEntry> {
  const map = getCooldownMap();
  const active: Record<string, ModelCooldownEntry> = {};
  for (const [model, entry] of map.entries()) {
    if (entry.until > now) {
      active[model] = entry;
    } else {
      map.delete(model);
    }
  }
  return active;
}

export function clearAllCooldowns(): void {
  getCooldownMap().clear();
}

export function orderModelsByCooldown(models: string[], now = Date.now()): string[] {
  const active = getActiveCooldowns(now);
  const ready: string[] = [];
  const cooled: string[] = [];
  for (const m of models) {
    if (active[m]) cooled.push(m);
    else ready.push(m);
  }
  // Put ready models first; keep cooled models at the end as a fail-open last resort
  return [...ready, ...cooled];
}

// ============================================================================
// Retry Classification & Fallback Execution
// ============================================================================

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

  if (statusCandidates.includes("400") || message.includes("invalid_argument")) {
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
  fn: (model: string) => Promise<T>,
  options?: { trackCooldown?: boolean }
): Promise<FallbackExecutionResult<T>> {
  const orderedModels = options?.trackCooldown ? orderModelsByCooldown(models) : models;
  const attemptedModels: string[] = [];
  let lastError: unknown;

  for (let i = 0; i < orderedModels.length; i++) {
    const model = orderedModels[i];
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
      if (options?.trackCooldown) {
        markModelCooldown(model, err);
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
    `Semua model Gemini yang aktif sedang padat atau kuota hariannya habis (dicoba: ${attemptedModels.join(" → ")}). Silakan coba beberapa saat lagi atau sinkronkan model di Panel Admin. Detail terakhir: ${detail}`
  );
}
