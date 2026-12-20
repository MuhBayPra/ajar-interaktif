import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const startSchema = z.object({
  action: z.literal("start"),
  studentName: z.string().trim().max(120).optional(),
  studentClass: z.string().trim().max(60).optional(),
});

const progressSchema = z.object({
  action: z.literal("progress"),
  sessionToken: z.string().min(16).max(128),
  progress: z.number().min(0).max(100),
});

const resultSchema = z.object({
  action: z.literal("result"),
  sessionToken: z.string().min(16).max(128),
  score: z.number().finite().nullable().optional(),
  maxScore: z.number().finite().nullable().optional(),
  progress: z.number().min(0).max(100).optional(),
  completed: z.boolean().optional(),
  summary: z.string().max(1000).optional().nullable(),
  details: z.unknown().optional(),
});

const submissionSchema = z.discriminatedUnion("action", [
  startSchema,
  progressSchema,
  resultSchema,
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const project = await prisma.project.findUnique({
    where: { slug },
    select: {
      id: true,
      status: true,
      isLinkActive: true,
      requireStudentInfo: true,
    },
  });

  if (!project || project.status !== "PUBLISHED" || !project.isLinkActive) {
    return NextResponse.json(
      { error: "Tautan pembelajaran tidak aktif." },
      { status: 410 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = submissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Format data pengiriman tidak valid." },
      { status: 400 }
    );
  }

  if (parsed.data.action === "start") {
    const cleanName = (parsed.data.studentName || "").trim();
    const cleanClass = (parsed.data.studentClass || "").trim() || null;

    if (project.requireStudentInfo && cleanName.length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi minimal 2 karakter." },
        { status: 400 }
      );
    }

    const sessionToken = crypto.randomBytes(24).toString("hex");
    const submission = await prisma.studentSubmission.create({
      data: {
        projectId: project.id,
        sessionToken,
        studentName: cleanName || "Siswa Anonim",
        studentClass: cleanClass,
        progress: 0,
        completed: false,
      },
      select: {
        id: true,
        sessionToken: true,
        studentName: true,
        studentClass: true,
      },
    });

    return NextResponse.json({ submission }, { status: 201 });
  }

  const existing = await prisma.studentSubmission.findFirst({
    where: {
      sessionToken: parsed.data.sessionToken,
      projectId: project.id,
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Sesi siswa tidak ditemukan." },
      { status: 404 }
    );
  }

  if (parsed.data.action === "progress") {
    const nextProgress = Math.max(existing.progress, Math.round(parsed.data.progress));
    const updated = await prisma.studentSubmission.update({
      where: { id: existing.id },
      data: { progress: nextProgress },
      select: { id: true, progress: true, completed: true, updatedAt: true },
    });
    return NextResponse.json({ submission: updated });
  }

  // action === "result"
  let detailsJson: string | null = existing.detailsJson;
  if (parsed.data.details !== undefined) {
    try {
      const serialized = JSON.stringify(parsed.data.details);
      detailsJson = serialized.length <= 50_000 ? serialized : serialized.slice(0, 50_000);
    } catch {
      detailsJson = null;
    }
  }

  const isCompleted = parsed.data.completed !== false;
  const nextProgress = isCompleted
    ? 100
    : Math.max(existing.progress, Math.round(parsed.data.progress ?? existing.progress));

  const updated = await prisma.studentSubmission.update({
    where: { id: existing.id },
    data: {
      score: parsed.data.score !== undefined ? parsed.data.score : existing.score,
      maxScore: parsed.data.maxScore !== undefined ? parsed.data.maxScore : existing.maxScore,
      progress: nextProgress,
      completed: existing.completed || isCompleted,
      completedAt: existing.completedAt ?? (isCompleted ? new Date() : null),
      summary: parsed.data.summary !== undefined ? parsed.data.summary : existing.summary,
      detailsJson,
    },
    select: {
      id: true,
      score: true,
      maxScore: true,
      progress: true,
      completed: true,
      summary: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ submission: updated });
}
