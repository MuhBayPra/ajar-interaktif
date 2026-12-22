"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Plus, Save, Trash2 } from "lucide-react";
import {
  AUTO_FALLBACK_SUMMARY,
  AVAILABLE_AI_MODELS,
  normalizeModelSelection,
} from "@/lib/ai/models";

interface AdminSettings {
  appName: string;
  registrationMode: "OPEN" | "INVITE_ONLY";
  dailyGenerationLimit: number;
  defaultAiModel: string;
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
  projectCount: number;
  todayAiCalls: number;
  totalAiCalls: number;
}

interface AdminClientProps {
  initialSettings: AdminSettings;
  stats: AdminStats;
  initialInvites: InviteItem[];
  teachers: TeacherRow[];
}

export function AdminClient({
  initialSettings,
  stats,
  initialInvites,
  teachers,
}: AdminClientProps) {
  const [settings, setSettings] = useState({
    ...initialSettings,
    defaultAiModel: normalizeModelSelection(initialSettings.defaultAiModel),
  });
  const [invites, setInvites] = useState(initialInvites);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsErr, setSettingsErr] = useState("");

  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newMaxUses, setNewMaxUses] = useState(30);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [inviteErr, setInviteErr] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg("");
    setSettingsErr("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsErr(data.error || "Gagal menyimpan pengaturan.");
        return;
      }
      setSettings({
        appName: data.settings.appName,
        registrationMode: data.settings.registrationMode,
        dailyGenerationLimit: data.settings.dailyGenerationLimit,
        defaultAiModel: data.settings.defaultAiModel,
      });
      setSettingsMsg("Pengaturan server berhasil disimpan.");
    } catch {
      setSettingsErr("Koneksi gagal saat menyimpan pengaturan.");
    } finally {
      setSavingSettings(false);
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
      setInvites((prev) => [
        {
          ...data.invite,
          createdAt: data.invite.createdAt,
        },
        ...prev,
      ]);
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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
          Panel Administrator
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Atur pendaftaran guru, kode undangan, batas kuota AI harian, dan pantau pemakaian server.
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
          ? "Status AI: GEMINI_API_KEY aktif di server dan siap memproses permintaan guru."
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
            Generate AI Hari Ini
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
        {/* Global Settings Form */}
        <section className="rounded-2xl border border-[#E7E5E0] bg-white p-6">
          <h2 className="text-lg font-bold text-[#1C1917]">Pengaturan Sistem &amp; Kuota AI</h2>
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
              <div className="space-y-2">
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
                    <span className="block text-xs text-[#57534E]">
                      Guru dapat mendaftar bebas tanpa kode undangan.
                    </span>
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
                    <span className="block text-sm font-semibold">Wajib Kode Undangan</span>
                    <span className="block text-xs text-[#57534E]">
                      Hanya guru yang memiliki Kode Undangan aktif yang dapat mendaftar.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="admin-quota" className="mb-1 block text-sm font-semibold">
                  Batas Harian Generate / Guru
                </label>
                <input
                  id="admin-quota"
                  type="number"
                  min={1}
                  max={500}
                  value={settings.dailyGenerationLimit}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      dailyGenerationLimit: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full rounded-xl border border-[#D6D3CB] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="admin-model" className="mb-1 block text-sm font-semibold">
                  Model Gemini Default
                </label>
                <select
                  id="admin-model"
                  value={settings.defaultAiModel}
                  onChange={(e) => setSettings({ ...settings, defaultAiModel: e.target.value })}
                  className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3 py-2 text-sm"
                >
                  {AVAILABLE_AI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-3.5 py-2.5 text-xs leading-relaxed text-[#115E59]">
              <strong>Urutan Auto-Fallback aktif:</strong> {AUTO_FALLBACK_SUMMARY}. Jika satu model
              kena rate-limit (429) atau kuota harian habis, server otomatis pindah ke model
              berikutnya tanpa error ke guru.
            </p>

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

          <div className="mt-4 space-y-2 max-h-80 overflow-y-auto">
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

      {/* Teachers usage table */}
      <section>
        <h2 className="mb-3 text-lg font-bold text-[#1C1917]">Statistik Pemakaian per Guru</h2>
        <div
          tabIndex={0}
          role="region"
          aria-label="Statistik pemakaian guru"
          className="data-table-wrapper"
        >
          <table className="data-table data-table-stacked">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Peran</th>
                <th>Total Media</th>
                <th>AI Hari Ini</th>
                <th>Total AI</th>
              </tr>
            </thead>
            <tbody>
              {teachers.map((t) => (
                <tr key={t.id}>
                  <th scope="row">{t.name}</th>
                  <td data-label="Email">{t.email}</td>
                  <td data-label="Peran">
                    <span className="rounded-full bg-[#F3F1EB] px-2.5 py-0.5 text-xs font-semibold text-[#1C1917]">
                      {t.role === "ADMIN" ? "Admin" : "Guru"}
                    </span>
                  </td>
                  <td data-label="Total Media">{t.projectCount}</td>
                  <td data-label="AI Hari Ini">{t.todayAiCalls}</td>
                  <td data-label="Total AI">{t.totalAiCalls}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
