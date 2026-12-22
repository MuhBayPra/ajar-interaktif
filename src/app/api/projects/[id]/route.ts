import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { isValidSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

const updateProjectSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  slug: z.string().trim().toLowerCase().max(64).optional(),
  subject: z.string().trim().max(80).nullable().optional(),
  gradeLevel: z.string().trim().max(80).nullable().optional(),
  interactiveType: z.string().trim().max(80).nullable().optional(),
  sourceFileName: z.string().trim().max(180).nullable().optional(),
  extractedText: z.string().max(120000).optional(),
  basePrompt: z.string().trim().min(10).max(40000).optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  isLinkActive: z.boolean().optional(),
  requireStudentInfo: z.boolean().optional(),
  activeVersionId: z.string().min(1).optional(),
});

export async function GET(
  _request: Request,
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
      versions: {
        orderBy: { versionNumber: "desc" },
      },
      messages: {
        orderBy: { createdAt: "asc" },
      },
      _count: {
        select: { submissions: true },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ project });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: { versions: { select: { id: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data pembaruan tidak valid." },
      { status: 400 }
    );
  }

  const data = { ...parsed.data };

  if (data.basePrompt !== undefined || data.extractedText !== undefined) {
    const settings = await getAppSettings();
    if (data.basePrompt !== undefined && data.basePrompt.length > settings.maxPromptChars) {
      return NextResponse.json(
        {
          error: `Panjang prompt melebihi batas Admin (${data.basePrompt.length.toLocaleString("id-ID")} / ${settings.maxPromptChars.toLocaleString("id-ID")} karakter).`,
        },
        { status: 400 }
      );
    }
    if (data.extractedText !== undefined && data.extractedText.length > settings.maxMaterialChars) {
      return NextResponse.json(
        {
          error: `Panjang teks materi/RPP melebihi batas Admin (${data.extractedText.length.toLocaleString("id-ID")} / ${settings.maxMaterialChars.toLocaleString("id-ID")} karakter).`,
        },
        { status: 400 }
      );
    }
  }

  if (data.slug !== undefined) {
    if (!isValidSlug(data.slug)) {
      return NextResponse.json(
        {
          error:
            "Slug link hanya boleh berisi huruf kecil, angka, dan tanda hubung (-) sepanjang 3-64 karakter.",
        },
        { status: 400 }
      );
    }
    const conflict = await prisma.project.findFirst({
      where: { slug: data.slug, NOT: { id } },
      select: { id: true },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "Slug link tersebut sudah dipakai oleh proyek lain." },
        { status: 409 }
      );
    }
  }

  if (data.activeVersionId !== undefined) {
    const validVersion = existing.versions.some((v) => v.id === data.activeVersionId);
    if (!validVersion) {
      return NextResponse.json(
        { error: "Versi yang dipilih tidak ditemukan pada proyek ini." },
        { status: 400 }
      );
    }
  }

  if (data.status === "PUBLISHED" && existing.versions.length === 0) {
    return NextResponse.json(
      { error: "Generate web interaktif terlebih dahulu sebelum mempublikasikan link." },
      { status: 400 }
    );
  }

  const updated = await prisma.project.update({
    where: { id },
    data,
    include: {
      versions: { orderBy: { versionNumber: "desc" } },
      messages: { orderBy: { createdAt: "asc" } },
      _count: { select: { submissions: true } },
    },
  });

  return NextResponse.json({ project: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.project.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  await prisma.project.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
