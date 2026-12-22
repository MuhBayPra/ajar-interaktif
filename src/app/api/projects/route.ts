import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { generateProjectSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

const createProjectSchema = z.object({
  title: z.string().trim().min(3, "Judul media minimal 3 karakter.").max(140),
  subject: z.string().trim().max(80).optional().nullable(),
  gradeLevel: z.string().trim().max(80).optional().nullable(),
  interactiveType: z.string().trim().max(80).optional().nullable(),
  sourceFileName: z.string().trim().max(180).optional().nullable(),
  extractedText: z.string().max(120000).default(""),
  basePrompt: z.string().trim().min(10, "Prompt lengkap minimal 10 karakter.").max(40000),
  requireStudentInfo: z.boolean().optional(),
});

export async function GET() {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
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
  });

  const data = projects.map((p) => {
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
      sourceFileName: p.sourceFileName,
      status: p.status,
      isLinkActive: p.isLinkActive,
      requireStudentInfo: p.requireStudentInfo,
      activeVersionId: p.activeVersionId,
      latestVersionNumber: activeVer?.versionNumber ?? 0,
      viewCount: p.viewCount,
      submissionCount: p.submissions.length,
      completedCount: p.submissions.filter((s) => s.completed).length,
      avgScorePct,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });

  return NextResponse.json({ projects: data });
}

export async function POST(request: Request) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data proyek tidak valid." },
      { status: 400 }
    );
  }

  const settings = await getAppSettings();
  if (parsed.data.basePrompt.length > settings.maxPromptChars) {
    return NextResponse.json(
      {
        error: `Panjang prompt melebihi batas Admin (${parsed.data.basePrompt.length.toLocaleString("id-ID")} / ${settings.maxPromptChars.toLocaleString("id-ID")} karakter).`,
      },
      { status: 400 }
    );
  }
  if ((parsed.data.extractedText || "").length > settings.maxMaterialChars) {
    return NextResponse.json(
      {
        error: `Panjang teks materi/RPP melebihi batas Admin (${parsed.data.extractedText.length.toLocaleString("id-ID")} / ${settings.maxMaterialChars.toLocaleString("id-ID")} karakter).`,
      },
      { status: 400 }
    );
  }

  let slug = generateProjectSlug(parsed.data.title);
  // Ensure uniqueness against unlikely collisions
  for (let i = 0; i < 3; i++) {
    const exists = await prisma.project.findUnique({ where: { slug }, select: { id: true } });
    if (!exists) break;
    slug = generateProjectSlug(parsed.data.title);
  }

  const project = await prisma.project.create({
    data: {
      userId: user.id,
      title: parsed.data.title,
      slug,
      subject: parsed.data.subject || null,
      gradeLevel: parsed.data.gradeLevel || null,
      interactiveType: parsed.data.interactiveType || null,
      sourceFileName: parsed.data.sourceFileName || null,
      extractedText: parsed.data.extractedText || "",
      basePrompt: parsed.data.basePrompt,
      requireStudentInfo: parsed.data.requireStudentInfo ?? true,
    },
  });

  return NextResponse.json({ project }, { status: 201 });
}
