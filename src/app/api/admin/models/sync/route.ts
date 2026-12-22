import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { syncAvailableModelsFromGoogle } from "@/lib/ai/provider";
import {
  clearAllCooldowns,
  getActiveCooldowns,
  parseEnabledFallbackModels,
  pickDefaultEnabledModels,
} from "@/lib/ai/models";

export const dynamic = "force-dynamic";

export async function POST() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  try {
    const { models, source } = await syncAvailableModelsFromGoogle();
    const current = await getAppSettings();
    const existingEnabled = parseEnabledFallbackModels(current.enabledFallbackModelsJson);
    const availableIdSet = new Set(models.map((m) => m.id));

    // Preserve admin's previously enabled models that still exist, or auto-pick free-friendly defaults
    const keptEnabled = existingEnabled.filter((id) => availableIdSet.has(id));
    const nextEnabled =
      keptEnabled.length > 0 ? keptEnabled : pickDefaultEnabledModels(models);

    const now = new Date();
    await prisma.appSetting.update({
      where: { id: "default" },
      data: {
        syncedModelsJson: JSON.stringify(models),
        enabledFallbackModelsJson: JSON.stringify(nextEnabled),
        modelsSyncedAt: now,
      },
    });

    clearAllCooldowns();

    return NextResponse.json({
      models,
      enabledFallbackModels: nextEnabled,
      modelsSyncedAt: now.toISOString(),
      source,
      cooldowns: getActiveCooldowns(),
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Gagal menarik daftar model dari Google Gemini API.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  clearAllCooldowns();
  return NextResponse.json({ ok: true, cooldowns: {} });
}
