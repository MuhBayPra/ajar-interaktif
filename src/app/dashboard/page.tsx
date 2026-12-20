import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { getQuotaStatus } from "@/lib/quota";
import { Navbar } from "@/components/Navbar";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [settings, quota, projects] = await Promise.all([
    getAppSettings(),
    getQuotaStatus(user.id, user.role),
    prisma.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      include: {
        versions: {
          select: { id: true, versionNumber: true },
          orderBy: { versionNumber: "desc" },
        },
        submissions: {
          select: { score: true, maxScore: true, completed: true },
        },
      },
    }),
  ]);

  const initialProjects = projects.map((p) => {
    const scored = p.submissions.filter(
      (s) => s.score !== null && s.maxScore !== null && s.maxScore > 0
    );
    const avgScorePct =
      scored.length > 0
        ? Math.round(
            scored.reduce((acc, s) => acc + ((s.score ?? 0) / (s.maxScore || 1)) * 100, 0) /
              scored.length
          )
        : null;
    const activeVer =
      p.versions.find((v) => v.id === p.activeVersionId) ?? p.versions[0];
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      subject: p.subject,
      gradeLevel: p.gradeLevel,
      interactiveType: p.interactiveType,
      status: p.status,
      isLinkActive: p.isLinkActive,
      requireStudentInfo: p.requireStudentInfo,
      latestVersionNumber: activeVer?.versionNumber ?? 0,
      viewCount: p.viewCount,
      submissionCount: p.submissions.length,
      completedCount: p.submissions.filter((s) => s.completed).length,
      avgScorePct,
      updatedAt: p.updatedAt.toISOString(),
    };
  });

  return (
    <div className="min-h-dvh bg-[#FAF9F5]">
      <Navbar appName={settings.appName} user={user} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <DashboardClient
          userName={user.name}
          initialProjects={initialProjects}
          quota={quota}
        />
      </main>
    </div>
  );
}
