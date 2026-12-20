import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";

const manualVersionSchema = z.object({
  htmlContent: z.string().trim().min(20, "Kode HTML terlalu pendek."),
  instruction: z.string().trim().max(200).optional(),
});

export async function POST(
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
    include: {
      versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { versionNumber: true } },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = manualVersionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Kode HTML tidak valid." },
      { status: 400 }
    );
  }

  const nextVersionNumber = (project.versions[0]?.versionNumber ?? 0) + 1;
  const saved = await prisma.$transaction(async (tx) => {
    const version = await tx.projectVersion.create({
      data: {
        projectId: project.id,
        versionNumber: nextVersionNumber,
        instruction: parsed.data.instruction || "Edit kode HTML manual oleh guru",
        htmlContent: parsed.data.htmlContent,
        modelUsed: "manual-edit",
      },
    });

    const updatedProject = await tx.project.update({
      where: { id: project.id },
      data: { activeVersionId: version.id },
      include: {
        versions: { orderBy: { versionNumber: "desc" } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    return { version, project: updatedProject };
  });

  return NextResponse.json({ version: saved.version, project: saved.project }, { status: 201 });
}
