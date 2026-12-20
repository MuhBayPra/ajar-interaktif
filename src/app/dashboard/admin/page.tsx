import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { getStartOfTodayJakarta } from "@/lib/quota";
import { Navbar } from "@/components/Navbar";
import { AdminClient } from "@/components/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const startOfToday = getStartOfTodayJakarta();
  const [
    settings,
    totalTeachers,
    totalProjects,
    totalSubmissions,
    todayGenerations,
    invites,
    teachers,
  ] = await Promise.all([
    getAppSettings(),
    prisma.user.count(),
    prisma.project.count(),
    prisma.studentSubmission.count(),
    prisma.aiUsageLog.count({ where: { createdAt: { gte: startOfToday } } }),
    prisma.inviteCode.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        _count: { select: { projects: true, usageLogs: true } },
        usageLogs: {
          where: { createdAt: { gte: startOfToday } },
          select: { id: true },
        },
      },
    }),
  ]);

  return (
    <div className="min-h-dvh bg-[#FAF9F5]">
      <Navbar appName={settings.appName} user={user} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <AdminClient
          initialSettings={{
            appName: settings.appName,
            registrationMode: settings.registrationMode,
            dailyGenerationLimit: settings.dailyGenerationLimit,
            defaultAiModel: settings.defaultAiModel,
          }}
          stats={{
            totalTeachers,
            totalProjects,
            totalSubmissions,
            todayGenerations,
            geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
            demoModeEnabled: process.env.ALLOW_DEMO_AI === "true",
          }}
          initialInvites={invites.map((i) => ({
            id: i.id,
            code: i.code,
            label: i.label,
            maxUses: i.maxUses,
            usedCount: i.usedCount,
            isActive: i.isActive,
            createdAt: i.createdAt.toISOString(),
          }))}
          teachers={teachers.map((t) => ({
            id: t.id,
            name: t.name,
            email: t.email,
            role: t.role,
            isActive: t.isActive,
            projectCount: t._count.projects,
            todayAiCalls: t.usageLogs.length,
            totalAiCalls: t._count.usageLogs,
          }))}
        />
      </main>
    </div>
  );
}
