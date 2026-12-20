import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { wrapInteractiveHtml } from "@/lib/sandbox/edubridge";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
      },
    },
  });

  if (!project) {
    return NextResponse.json(
      { error: "Tautan pembelajaran tidak ditemukan.", reason: "NOT_FOUND" },
      { status: 404 }
    );
  }

  if (project.status !== "PUBLISHED" || !project.isLinkActive) {
    return NextResponse.json(
      {
        error: "Tautan pembelajaran ini sedang dinonaktifkan oleh guru.",
        reason: "INACTIVE",
        title: project.title,
      },
      { status: 410 }
    );
  }

  const activeVersion =
    project.versions.find((v) => v.id === project.activeVersionId) ?? project.versions[0];

  if (!activeVersion) {
    return NextResponse.json(
      {
        error: "Konten media pembelajaran belum tersedia.",
        reason: "NO_CONTENT",
      },
      { status: 404 }
    );
  }

  // Increment view count asynchronously without blocking response failure
  prisma.project
    .update({
      where: { id: project.id },
      data: { viewCount: { increment: 1 } },
    })
    .catch(() => {});

  const wrappedHtml = wrapInteractiveHtml(activeVersion.htmlContent, {
    title: project.title,
  });

  return NextResponse.json({
    project: {
      id: project.id,
      title: project.title,
      slug: project.slug,
      subject: project.subject,
      gradeLevel: project.gradeLevel,
      requireStudentInfo: project.requireStudentInfo,
      versionNumber: activeVersion.versionNumber,
    },
    wrappedHtml,
  });
}
