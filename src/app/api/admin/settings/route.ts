import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { getStartOfTodayJakarta } from "@/lib/quota";
import {
  getActiveCooldowns,
  parseEnabledFallbackModels,
  parseSyncedModels,
  pickDefaultEnabledModels,
} from "@/lib/ai/models";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  appName: z.string().trim().min(2).max(60).optional(),
  registrationMode: z.enum(["OPEN", "INVITE_ONLY"]).optional(),
  dailyGenerationLimit: z.number().int().min(1).max(10000).optional(),
  creditPeriod: z.enum(["DAILY", "TOTAL"]).optional(),
  maxPromptChars: z.number().int().min(200).max(40000).optional(),
  maxRevisionChars: z.number().int().min(100).max(8000).optional(),
  maxMaterialChars: z.number().int().min(1000).max(60000).optional(),
  defaultAiModel: z.string().trim().min(3).max(80).optional(),
  enabledFallbackModels: z.array(z.string().trim().min(3).max(80)).min(1).max(30).optional(),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const startOfToday = getStartOfTodayJakarta();
  const [settings, totalTeachers, totalProjects, totalSubmissions, todayGenerations, teachers] =
    await Promise.all([
      getAppSettings(),
      prisma.user.count(),
      prisma.project.count(),
      prisma.studentSubmission.count(),
      prisma.aiUsageLog.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          customCreditLimit: true,
          createdAt: true,
          _count: {
            select: {
              projects: true,
              usageLogs: true,
            },
          },
          usageLogs: {
            where: { createdAt: { gte: startOfToday } },
            select: { id: true },
          },
        },
      }),
    ]);

  const syncedModels = parseSyncedModels(settings.syncedModelsJson);
  const savedEnabled = parseEnabledFallbackModels(settings.enabledFallbackModelsJson);
  const enabledFallbackModels =
    savedEnabled.length > 0 ? savedEnabled : pickDefaultEnabledModels(syncedModels);

  return NextResponse.json({
    settings: {
      appName: settings.appName,
      registrationMode: settings.registrationMode,
      dailyGenerationLimit: settings.dailyGenerationLimit,
      creditPeriod: settings.creditPeriod,
      maxPromptChars: settings.maxPromptChars,
      maxRevisionChars: settings.maxRevisionChars,
      maxMaterialChars: settings.maxMaterialChars,
      defaultAiModel: settings.defaultAiModel,
      modelsSyncedAt: settings.modelsSyncedAt,
    },
    syncedModels,
    enabledFallbackModels,
    cooldowns: getActiveCooldowns(),
    stats: {
      totalTeachers,
      totalProjects,
      totalSubmissions,
      todayGenerations,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      demoModeEnabled: process.env.ALLOW_DEMO_AI === "true",
    },
    teachers: teachers.map((t) => ({
      id: t.id,
      name: t.name,
      email: t.email,
      role: t.role,
      isActive: t.isActive,
      customCreditLimit: t.customCreditLimit,
      effectiveCreditLimit: t.customCreditLimit ?? settings.dailyGenerationLimit,
      createdAt: t.createdAt,
      projectCount: t._count.projects,
      totalAiCalls: t._count.usageLogs,
      todayAiCalls: t.usageLogs.length,
    })),
  });
}

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data pengaturan tidak valid." },
      { status: 400 }
    );
  }

  await getAppSettings();
  const { enabledFallbackModels, ...scalarData } = parsed.data;
  const updated = await prisma.appSetting.update({
    where: { id: "default" },
    data: {
      ...scalarData,
      ...(enabledFallbackModels
        ? { enabledFallbackModelsJson: JSON.stringify(enabledFallbackModels) }
        : {}),
    },
  });

  const syncedModels = parseSyncedModels(updated.syncedModelsJson);
  const nextEnabled = parseEnabledFallbackModels(updated.enabledFallbackModelsJson);

  return NextResponse.json({
    settings: {
      appName: updated.appName,
      registrationMode: updated.registrationMode,
      dailyGenerationLimit: updated.dailyGenerationLimit,
      creditPeriod: updated.creditPeriod,
      maxPromptChars: updated.maxPromptChars,
      maxRevisionChars: updated.maxRevisionChars,
      maxMaterialChars: updated.maxMaterialChars,
      defaultAiModel: updated.defaultAiModel,
      modelsSyncedAt: updated.modelsSyncedAt,
    },
    syncedModels,
    enabledFallbackModels:
      nextEnabled.length > 0 ? nextEnabled : pickDefaultEnabledModels(syncedModels),
  });
}
