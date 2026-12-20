import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { Navbar } from "@/components/Navbar";
import { ResultsClient } from "@/components/ResultsClient";

export const dynamic = "force-dynamic";

export default async function ProjectResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const [settings, project] = await Promise.all([
    getAppSettings(),
    prisma.project.findFirst({
      where: { id, userId: user.id },
      include: {
        submissions: {
          orderBy: { updatedAt: "desc" },
        },
      },
    }),
  ]);

  if (!project) notFound();

  const serializedSubmissions = project.submissions.map((s) => ({
    id: s.id,
    studentName: s.studentName,
    studentClass: s.studentClass,
    score: s.score,
    maxScore: s.maxScore,
    progress: s.progress,
    completed: s.completed,
    summary: s.summary,
    detailsJson: s.detailsJson,
    startedAt: s.startedAt.toISOString(),
    completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    updatedAt: s.updatedAt.toISOString(),
  }));

  return (
    <div className="min-h-dvh bg-[#FAF9F5]">
      <Navbar appName={settings.appName} user={user} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <ResultsClient
          project={{
            id: project.id,
            title: project.title,
            slug: project.slug,
            subject: project.subject,
            gradeLevel: project.gradeLevel,
            viewCount: project.viewCount,
          }}
          initialSubmissions={serializedSubmissions}
        />
      </main>
    </div>
  );
}
