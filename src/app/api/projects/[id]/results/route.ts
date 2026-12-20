import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      title: true,
      slug: true,
      subject: true,
      gradeLevel: true,
      status: true,
      isLinkActive: true,
      viewCount: true,
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  const url = new URL(request.url);
  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const classFilter = (url.searchParams.get("studentClass") || "").trim();

  const allSubmissions = await prisma.studentSubmission.findMany({
    where: { projectId: id },
    orderBy: { updatedAt: "desc" },
  });

  const classes = Array.from(
    new Set(
      allSubmissions
        .map((s) => s.studentClass?.trim())
        .filter((c): c is string => Boolean(c))
    )
  ).sort();

  const filtered = allSubmissions.filter((s) => {
    const matchClass = !classFilter || (s.studentClass || "").trim() === classFilter;
    const matchSearch =
      !search ||
      s.studentName.toLowerCase().includes(search) ||
      (s.studentClass || "").toLowerCase().includes(search);
    return matchClass && matchSearch;
  });

  const scored = filtered.filter(
    (s) => s.score !== null && s.maxScore !== null && s.maxScore > 0
  );
  const pctValues = scored.map((s) => ((s.score ?? 0) / (s.maxScore || 1)) * 100);
  const avgScorePct =
    pctValues.length > 0
      ? Math.round(pctValues.reduce((a, b) => a + b, 0) / pctValues.length)
      : null;
  const highestScorePct = pctValues.length > 0 ? Math.round(Math.max(...pctValues)) : null;

  return NextResponse.json({
    project,
    classes,
    kpis: {
      totalStudents: filtered.length,
      completedCount: filtered.filter((s) => s.completed).length,
      avgScorePct,
      highestScorePct,
    },
    submissions: filtered,
  });
}
