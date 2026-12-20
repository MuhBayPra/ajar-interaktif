import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { getStartOfTodayJakarta } from "@/lib/quota";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  appName: z.string().trim().min(2).max(60).optional(),
  registrationMode: z.enum(["OPEN", "INVITE_ONLY"]).optional(),
  dailyGenerationLimit: z.number().int().min(1).max(500).optional(),
  defaultAiModel: z.string().trim().min(3).max(80).optional(),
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

  return NextResponse.json({
    settings,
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
  const updated = await prisma.appSetting.update({
    where: { id: "default" },
    data: parsed.data,
  });

  return NextResponse.json({ settings: updated });
}
