"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  type ModelCooldownEntry,
  type SyncedAiModel,
  normalizeModelSelection,
} from "@/lib/ai/models";

interface AdminSettings {
  appName: string;
  registrationMode: "OPEN" | "INVITE_ONLY";
  dailyGenerationLimit: number;
  creditPeriod: "DAILY" | "TOTAL";
  maxPromptChars: number;
  maxRevisionChars: number;
  maxMaterialChars: number;
  defaultAiModel: string;
  modelsSyncedAt: string | null;
}

interface AdminStats {
  totalTeachers: number;
  totalProjects: number;
  totalSubmissions: number;
  todayGenerations: number;
  geminiConfigured: boolean;
  demoModeEnabled: boolean;
}

interface InviteItem {
  id: string;
  code: string;
  label: string | null;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

interface TeacherRow {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "TEACHER";
  isActive: boolean;
  customCreditLimit: number | null;
  projectCount: number;
  todayAiCalls: number;
  totalAiCalls: number;
}

interface AdminClientProps {
  initialSettings: AdminSettings;
  initialSyncedModels: SyncedAiModel[];
  initialEnabledFallbackModels: string[];
  initialCooldowns: Record<string, ModelCooldownEntry>;
  stats: AdminStats;
  initialInvites: InviteItem[];
  initialTeachers: TeacherRow[];
}

export function AdminClient({
  initialSettings,
  initialSyncedModels,
  initialEnabledFallbackModels,
  initialCooldowns,
  stats,
  initialInvites,
  initialTeachers,
}: AdminClientProps) {
  const [syncedModels, setSyncedModels] = useState<SyncedAiModel[]>(initialSyncedModels);
  const [enabledModels, setEnabledModels] = useState<string[]>(initialEnabledFallbackModels);
  const [cooldowns, setCooldowns] =
    useState<Record<string, ModelCooldownEntry>>(initialCooldowns);
  const [settings, setSettings] = useState<AdminSettings>({
    ...initialSettings,
    defaultAiModel: normalizeModelSelection(
      initialSettings.defaultAiModel,
      initialSyncedModels.map((m) => m.id)
    ),
  });

  const [invites, setInvites] = useState(initialInvites);
  const [teachers, setTeachers] = useState<TeacherRow[]>(initialTeachers);
  const [creditDrafts, setCreditDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const t of initialTeachers) {
      map[t.id] = t.customCreditLimit !== null ? String(t.customCreditLimit) : "";
    }
    return map;
  });
  const [savingTeacherId, setSavingTeacherId] = useState<string | null>(null);
  const [teacherStatusMsg, setTeacherStatusMsg] = useState("");

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsErr, setSettingsErr] = useState("");

  const [syncingModels, setSyncingModels] = useState(false);
  const [savingModels, setSavingModels] = useState(false);
  const [modelMsg, setModelMsg] = useState("");
  const [modelErr, setModelErr] = useState("");

  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newMaxUses, setNewMaxUses] = useState(30);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [inviteErr, setInviteErr] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const orderedDisplayModels: SyncedAiModel[] = [
    ...enabledModels
      .map((id) => syncedModels.find((m) => m.id === id))
      .filter((m): m is SyncedAiModel => Boolean(m)),
    ...syncedModels.filter((m) => !enabledModels.includes(m.id)),
  ];

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg("");
    setSettingsErr("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appName: settings.appName,
          registrationMode: settings.registrationMode,
          dailyGenerationLimit: settings.dailyGenerationLimit,
          creditPeriod: settings.creditPeriod,
          maxPromptChars: settings.maxPromptChars,
          maxRevisionChars: settings.maxRevisionChars,
          maxMaterialChars: settings.maxMaterialChars,
          defaultAiModel: settings.defaultAiModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsErr(data.error || "Gagal menyimpan pengaturan.");
        return;
      }
      setSettings((prev) => ({
        ...prev,
        ...data.settings,
      }));
      setSettingsMsg("Pengaturan sistem, kredit, dan batas prompt berhasil disimpan.");
    } catch {
      setSettingsErr("Koneksi gagal saat menyimpan pengaturan.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSyncGoogleModels() {
    setSyncingModels(true);
    setModelMsg("");
    setModelErr("");
    try {
      const res = await fetch("/api/admin/models/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setModelErr(data.error || "Gagal menarik model dari Google API.");
        return;
      }
      setSyncedModels(data.models);
      setEnabledModels(data.enabledFallbackModels);
      setCooldowns(data.cooldowns || {});
      setSettings((prev) => ({ ...prev, modelsSyncedAt: data.modelsSyncedAt }));
      setModelMsg(
        data.source === "google-api"
          ? `Berhasil menarik ${data.models.length} model text-generation langsung dari Google API.`
          : `Mode demo: memuat ${data.models.length} model bawaan. Isi GEMINI_API_KEY di Coolify untuk sinkronisasi live.`
      );
    } catch {
      setModelErr("Koneksi gagal saat menyinkronkan model.");
    } finally {
      setSyncingModels(false);
    }
  }

  async function handleResetCooldowns() {
    setModelMsg("");
    setModelErr("");
    const res = await fetch("/api/admin/models/sync", { method: "DELETE" });
    if (res.ok) {
      setCooldowns({});
      setModelMsg("Seluruh status cooldown model telah direset.");
    }
  }

  function toggleModelEnabled(id: string) {
    setEnabledModels((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // minimal 1 model aktif
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  }

  function moveEnabledModel(id: string, direction: -1 | 1) {
    setEnabledModels((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  async function handleSaveEnabledModels() {
    if (enabledModels.length === 0) {
      setModelErr("Minimal 1 model harus aktif untuk Auto-Fallback.");
      return;
    }
    setSavingModels(true);
    setModelMsg("");
    setModelErr("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabledFallbackModels: enabledModels }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModelErr(data.error || "Gagal menyimpan urutan model.");
        return;
      }
      setEnabledModels(data.enabledFallbackModels);
      setModelMsg("Daftar dan urutan prioritas Auto-Fallback berhasil disimpan.");
    } catch {
      setModelErr("Koneksi gagal saat menyimpan urutan model.");
    } finally {
      setSavingModels(false);
    }
  }

  async function handleSaveTeacherCredit(teacher: TeacherRow) {
    setSavingTeacherId(teacher.id);
    setTeacherStatusMsg("");
    const raw = (creditDrafts[teacher.id] ?? "").trim();
    const parsedLimit = raw === "" ? null : Math.max(0, Math.min(10000, Number(raw)));
    if (raw !== "" && Number.isNaN(parsedLimit)) {
      setSavingTeacherId(null);
      return;
    }

    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customCreditLimit: parsedLimit }),
      });
      const data = await res.json();
      if (res.ok) {
        setTeachers((prev) =>
          prev.map((t) =>
            t.id === teacher.id
              ? { ...t, customCreditLimit: data.teacher.customCreditLimit }
              : t
          )
        );
        setTeacherStatusMsg(
          parsedLimit === null
            ? `Kredit ${teacher.name} dikembalikan mengikuti default (${settings.dailyGenerationLimit}).`
            : `Kredit khusus ${teacher.name} diatur menjadi ${parsedLimit}.`
        );
      }
    } finally {
      setSavingTeacherId(null);
    }
  }

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    setCreatingInvite(true);
    setInviteErr("");
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode.trim() || undefined,
          label: newLabel.trim() || undefined,
          maxUses: Number(newMaxUses) || 30,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteErr(data.error || "Gagal membuat kode undangan.");
        return;
      }
      setInvites((prev) => [{ ...data.invite, createdAt: data.invite.createdAt }, ...prev]);
      setNewCode("");
      setNewLabel("");
      setNewMaxUses(30);
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleToggleInvite(invite: InviteItem) {
    const res = await fetch(`/api/admin/invites/${invite.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !invite.isActive }),
    });
    if (res.ok) {
      setInvites((prev) =>
        prev.map((i) => (i.id === invite.id ? { ...i, isActive: !i.isActive } : i))
      );
    }
  }

  async function handleDeleteInvite(id: string) {
    const res = await fetch(`/api/admin/invites/${id}`, { method: "DELETE" });
    if (res.ok) {
      setInvites((prev) => prev.filter((i) => i.id !== id));
    }
  }

  async function handleCopyCode(invite: InviteItem) {
    try {
      await navigator.clipboard.writeText(invite.code);
      setCopiedId(invite.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  const cooldownCount = Object.keys(cooldowns).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
          Panel Administrator
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Atur limit kredit guru, batas panjang prompt &amp; materi, sinkronisasi model langsung
          dari Google API, dan kode undangan.
        </p>
      </div>

      {/* Status Gemini Key */}
      <div
        className={`rounded-2xl border px-4 py-3 text-sm ${
          stats.geminiConfigured
            ? "border-teal-200 bg-teal-50 text-teal-900"
            : stats.demoModeEnabled
            ? "border-amber-200 bg-amber-50 text-amber-900"
            : "border-red-200 bg-red-50 text-red-900"
        }`}
      >
        {stats.geminiConfigured
          ? "Status AI: GEMINI_API_KEY aktif di server dan siap menarik model serta memproses permintaan guru."
          : stats.demoModeEnabled
          ? "Status AI: Mode Demo aktif (ALLOW_DEMO_AI=true). Tambahkan GEMINI_API_KEY di Coolify untuk memakai Gemini API asli."
          : "Perhatian: GEMINI_API_KEY belum diisi di environment variable Coolify."}
      </div>

      {/* Stats */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Total Guru / Admin
          </div>
          <div className="mt-2 text-3xl font-bold text-[#1C1917]">{stats.totalTeachers}</div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Total Media Dibuat
          </div>
          <div className="mt-2 text-3xl font-bold text-[#1C1917]">{stats.totalProjects}</div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Kredit Terpakai Hari Ini
          </div>
          <div className="mt-2 text-3xl font-bold text-[#D97706]">{stats.todayGenerations}</div>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Total Sesi Siswa
          </div>
          <div className="mt-2 text-3xl font-bold text-[#0F766E]">{stats.totalSubmissions}</div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Global Settings: Credits, Prompt Limits & Registration */}
        <section className="rounded-2xl border border-[#E7E5E0] bg-white p-6">
          <h2 className="text-lg font-bold text-[#1C1917]">
            Pengaturan Kredit, Batas Prompt &amp; Akses
          </h2>
          {settingsMsg && (
            <div role="status" className="mt-3 rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-800">
              {settingsMsg}
            </div>
          )}
          {settingsErr && (
            <div role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {settingsErr}
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="mt-4 space-y-4">
            <div>
              <label htmlFor="admin-app-name" className="mb-1 block text-sm font-semibold">
                Nama Aplikasi
              </label>
              <input
                id="admin-app-name"
                type="text"
                required
                value={settings.appName}
                onChange={(e) => setSettings({ ...settings, appName: e.target.value })}
                className="w-full rounded-xl border border-[#D6D3CB] px-3.5 py-2 text-sm"
              />
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Mode Pendaftaran Guru Baru</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-start gap-2.5 rounded-xl border border-[#E7E5E0] p-3 cursor-pointer">
                  <input
                    type="radio"
                    name="registrationMode"
                    checked={settings.registrationMode === "OPEN"}
                    onChange={() => setSettings({ ...settings, registrationMode: "OPEN" })}
                    className="mt-0.5 accent-[#0F766E]"
                  />
                  <span>
                    <span className="block text-sm font-semibold">Terbuka</span>
                    <span className="block text-xs text-[#57534E]">Bebas tanpa kode</span>
                  </span>
                </label>
                <label className="flex items-start gap-2.5 rounded-xl border border-[#E7E5E0] p-3 cursor-pointer">
                  <input
                    type="radio"
                    name="registrationMode"
                    checked={settings.registrationMode === "INVITE_ONLY"}
                    onChange={() => setSettings({ ...settings, registrationMode: "INVITE_ONLY" })}
                    className="mt-0.5 accent-[#0F766E]"
                  />
                  <span>
                    <span className="block text-sm font-semibold">Kode Undangan</span>
                    <span className="block text-xs text-[#57534E]">Khusus guru diundang</span>
                  </span>
                </label>
              </div>
            </fieldset>

            {/* Credit Limits */}
            <div className="rounded-xl border border-[#E7E5E0] bg-[#FAF9F5] p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wide text-[#57534E]">
                Limit Kredit AI per Guru (1 Generate / Revisi = 1 Kredit)
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="admin-quota" className="mb-1 block text-xs font-semibold text-[#1C1917]">
                    Jumlah Kredit Default / Guru
                  </label>
                  <input
                    id="admin-quota"
                    type="number"
                    min={1}
                    max={10000}
                    value={settings.dailyGenerationLimit}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        dailyGenerationLimit: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="admin-credit-period" className="mb-1 block text-xs font-semibold text-[#1C1917]">
                    Periode Reset Kredit
                  </label>
                  <select
                    id="admin-credit-period"
                    value={settings.creditPeriod}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        creditPeriod: e.target.value as "DAILY" | "TOTAL",
                      })
                    }
                    className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm"
                  >
                    <option value="DAILY">Harian (Reset tiap hari)</option>
                    <option value="TOTAL">Total per Akun (Tidak reset)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Prompt & Material Char Limits */}
            <div className="rounded-xl border border-[#E7E5E0] bg-[#FAF9F5] p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wide text-[#57534E]">
                Batas Panjang Karakter Prompt &amp; Materi (Hemat Token)
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="admin-max-prompt" className="mb-1 block text-xs font-semibold text-[#1C1917]">
                    Prompt Awal
                  </label>
                  <input
                    id="admin-max-prompt"
                    type="number"
                    min={200}
                    max={40000}
                    step={100}
                    value={settings.maxPromptChars}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxPromptChars: Math.max(200, Number(e.target.value) || 200),
                      })
                    }
                    className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="admin-max-revision" className="mb-1 block text-xs font-semibold text-[#1C1917]">
                    Chat Revisi
                  </label>
                  <input
                    id="admin-max-revision"
                    type="number"
                    min={100}
                    max={8000}
                    step={50}
                    value={settings.maxRevisionChars}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxRevisionChars: Math.max(100, Number(e.target.value) || 100),
                      })
                    }
                    className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="admin-max-material" className="mb-1 block text-xs font-semibold text-[#1C1917]">
                    Teks RPP/Materi
                  </label>
                  <input
                    id="admin-max-material"
                    type="number"
                    min={1000}
                    max={60000}
                    step={500}
                    value={settings.maxMaterialChars}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxMaterialChars: Math.max(1000, Number(e.target.value) || 1000),
                      })
                    }
                    className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="admin-model" className="mb-1 block text-sm font-semibold">
                Mode Pemilihan Model Gemini
              </label>
              <select
                id="admin-model"
                value={settings.defaultAiModel}
                onChange={(e) => setSettings({ ...settings, defaultAiModel: e.target.value })}
                className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm"
              >
                <option value="auto">
                  Otomatis Hemat Kuota (Ikuti urutan Auto-Fallback di samping)
                </option>
                {syncedModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    Utamakan {m.displayName} ({m.id}) + Auto-Fallback
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </form>
        </section>

        {/* Right Column: Live Google Model Sync & Invite Codes */}
        <div className="space-y-6">
          {/* Dynamic Google Model Sync + Priority Ordering */}
          <section className="rounded-2xl border border-[#E7E5E0] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#1C1917]">
                  Model Google &amp; Auto-Fallback
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {cooldownCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetCooldowns}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset Cooldown ({cooldownCount})
                  </button>
                )}
                <button
                  type="button"
                  disabled={syncingModels}
                  onClick={handleSyncGoogleModels}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncingModels ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  {syncingModels ? "Menarik..." : "Tarik Model dari Google"}
                </button>
              </div>
            </div>

            <p className="mt-1.5 text-xs text-[#57534E]">
              Tarik daftar model aktif langsung dari akun <code className="font-mono">GEMINI_API_KEY</code>{" "}
              Anda tanpa ubah kode. Centang dan urutkan prioritas Auto-Fallback (model yang kena
              limit 429 / kuota 0 otomatis masuk cooldown dan dilompati).
              {settings.modelsSyncedAt && (
                <span className="ml-1 font-medium text-[#0F766E]">
                  · Terakhir sync:{" "}
                  {new Intl.DateTimeFormat("id-ID", {
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(settings.modelsSyncedAt))}
                </span>
              )}
            </p>

            {modelMsg && (
              <div role="status" className="mt-3 rounded-xl bg-teal-50 px-3 py-2 text-xs text-teal-800">
                {modelMsg}
              </div>
            )}
            {modelErr && (
              <div role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                {modelErr}
              </div>
            )}

            <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {orderedDisplayModels.map((m) => {
                const enabledIdx = enabledModels.indexOf(m.id);
                const isEnabled = enabledIdx >= 0;
                const cd = cooldowns[m.id];
                return (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isEnabled
                        ? "border-[#CCFBF1] bg-[#F0FDFA]"
                        : "border-[#E7E5E0] bg-[#FAF9F5] opacity-75"
                    }`}
                  >
                    <label className="flex min-w-0 flex-1 items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => toggleModelEnabled(m.id)}
                        className="h-4 w-4 shrink-0 accent-[#0F766E]"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isEnabled && (
                            <span className="rounded bg-[#0F766E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              #{enabledIdx + 1}
                            </span>
                          )}
                          <span className="truncate text-xs font-bold text-[#1C1917]">
                            {m.displayName}
                          </span>
                          {cd && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              Cooldown
                            </span>
                          )}
                        </div>
                        <div className="truncate font-mono text-[11px] text-[#78716C]">{m.id}</div>
                      </div>
                    </label>

                    {isEnabled && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={enabledIdx === 0}
                          onClick={() => moveEnabledModel(m.id, -1)}
                          aria-label={`Naikkan prioritas ${m.id}`}
                          className="rounded-lg border border-[#D6D3CB] bg-white p-1 text-[#57534E] hover:text-[#1C1917] disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={enabledIdx === enabledModels.length - 1}
                          onClick={() => moveEnabledModel(m.id, 1)}
                          aria-label={`Turunkan prioritas ${m.id}`}
                          className="rounded-lg border border-[#D6D3CB] bg-white p-1 text-[#57534E] hover:text-[#1C1917] disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                disabled={savingModels}
                onClick={handleSaveEnabledModels}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {savingModels ? "Menyimpan..." : "Simpan Urutan Fallback"}
              </button>
            </div>
          </section>

          {/* Invite Codes Manager */}
          <section className="rounded-2xl border border-[#E7E5E0] bg-white p-6">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#1C1917]">Kode Undangan Guru</h2>
            </div>

            {inviteErr && (
              <div role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                {inviteErr}
              </div>
            )}

            <form onSubmit={handleCreateInvite} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="invite-code-input" className="mb-1 block text-xs font-semibold text-[#57534E]">
                    Kode (kosongkan = acak)
                  </label>
                  <input
                    id="invite-code-input"
                    type="text"
                    placeholder="Contoh: GURU-IPA26"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-[#D6D3CB] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="invite-label-input" className="mb-1 block text-xs font-semibold text-[#57534E]">
                    Label Keterangan
                  </label>
                  <input
                    id="invite-label-input"
                    type="text"
                    placeholder="Misal: Guru IPA & Sains"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    className="w-full rounded-xl border border-[#D6D3CB] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="sm:w-40">
                  <label htmlFor="invite-max-uses" className="mb-1 block text-xs font-semibold text-[#57534E]">
                    Maks. Pemakaian
                  </label>
                  <input
                    id="invite-max-uses"
                    type="number"
                    min={1}
                    max={1000}
                    value={newMaxUses}
                    onChange={(e) => setNewMaxUses(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D6D3CB] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingInvite}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {creatingInvite ? "Membuat..." : "Buat Kode Undangan"}
                </button>
              </div>
            </form>

            <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
              {invites.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#D6D3CB] py-6 text-center text-xs text-[#78716C]">
                  Belum ada kode undangan. Buat kode di atas untuk membatasi pendaftaran guru.
                </p>
              ) : (
                invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E0] bg-[#FAF9F5] px-3.5 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#1C1917]">{inv.code}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            inv.isActive
                              ? "bg-teal-100 text-teal-800"
                              : "bg-stone-200 text-stone-600"
                          }`}
                        >
                          {inv.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <div className="text-xs text-[#78716C]">
                        {inv.label || "Tanpa label"} · Terpakai {inv.usedCount}/{inv.maxUses}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(inv)}
                        className="rounded-lg border border-[#D6D3CB] bg-white p-1.5 text-[#57534E] hover:text-[#1C1917]"
                        title="Salin kode"
                      >
                        {copiedId === inv.id ? (
                          <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleInvite(inv)}
                        className="rounded-lg border border-[#D6D3CB] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EB]"
                      >
                        {inv.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteInvite(inv.id)}
                        aria-label={`Hapus kode ${inv.code}`}
                        className="rounded-lg p-1.5 text-[#78716C] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Teachers usage & per-teacher credit override table */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#1C1917]">
              Statistik &amp; Atur Limit Kredit per Guru
            </h2>
            <p className="text-xs text-[#57534E]">
              Kosongkan kolom Limit Khusus agar guru mengikuti limit default ({settings.dailyGenerationLimit}{" "}
              kredit {settings.creditPeriod === "TOTAL" ? "total" : "/ hari"}).
            </p>
          </div>
          {teacherStatusMsg && (
            <span role="status" className="rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">
              {teacherStatusMsg}
            </span>
          )}
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Statistik pemakaian dan limit kredit guru"
          className="data-table-wrapper"
        >
          <table className="data-table data-table-stacked">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Peran</th>
                <th>Media</th>
                <th>Kredit Terpakai</th>
                <th>Limit Khusus</th>
              </tr>
            </thead>
            <tbody>
              {teachers.map((t) => {
                const used =
                  settings.creditPeriod === "TOTAL" ? t.totalAiCalls : t.todayAiCalls;
                const effectiveLimit = t.customCreditLimit ?? settings.dailyGenerationLimit;
                return (
                  <tr key={t.id}>
                    <th scope="row">{t.name}</th>
                    <td data-label="Email">{t.email}</td>
                    <td data-label="Peran">
                      <span className="rounded-full bg-[#F3F1EB] px-2.5 py-0.5 text-xs font-semibold text-[#1C1917]">
                        {t.role === "ADMIN" ? "Admin" : "Guru"}
                      </span>
                    </td>
                    <td data-label="Media">{t.projectCount}</td>
                    <td data-label="Kredit Terpakai">
                      {t.role === "ADMIN" ? (
                        <span className="text-xs text-[#57534E]">{used} (Tanpa batas)</span>
                      ) : (
                        <span className="font-semibold text-[#1C1917]">
                          {used} / {effectiveLimit}
                        </span>
                      )}
                    </td>
                    <td data-label="Limit Khusus">
                      {t.role === "ADMIN" ? (
                        <span className="text-xs text-[#78716C]">-</span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            placeholder={`Default (${settings.dailyGenerationLimit})`}
                            aria-label={`Limit kredit khusus untuk ${t.name}`}
                            value={creditDrafts[t.id] ?? ""}
                            onChange={(e) =>
                              setCreditDrafts((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            className="w-28 rounded-lg border border-[#D6D3CB] bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            disabled={savingTeacherId === t.id}
                            onClick={() => handleSaveTeacherCredit(t)}
                            className="rounded-lg border border-[#0F766E] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-50"
                          >
                            {savingTeacherId === t.id ? "..." : "Simpan"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
