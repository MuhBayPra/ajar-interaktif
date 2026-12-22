import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { resolveActiveFallbackChain } from "@/lib/ai/models";
import { aiProvider } from "@/lib/ai/provider";
import { getQuotaStatus } from "@/lib/quota";

const reviseSchema = z.object({
  instruction: z.string().trim().min(4, "Instruksi revisi minimal 4 karakter.").max(8000),
  model: z.string().trim().max(80).optional(),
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
      versions: { orderBy: { versionNumber: "desc" } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  const activeVersion =
    project.versions.find((v) => v.id === project.activeVersionId) ?? project.versions[0];
  if (!activeVersion) {
    return NextResponse.json(
      { error: "Belum ada versi awal untuk direvisi. Silakan generate terlebih dahulu." },
      { status: 400 }
    );
  }

  const quota = await getQuotaStatus(user.id, user.role);
  if (!quota.allowed) {
    const periodLabel = quota.period === "TOTAL" ? "total akun" : "hari ini";
    return NextResponse.json(
      {
        error: `Kredit AI Anda (${quota.limit} kredit ${periodLabel}) sudah habis. Hubungi Admin jika membutuhkan tambahan kredit.`,
      },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = reviseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Instruksi revisi tidak valid." },
      { status: 400 }
    );
  }

  const settings = await getAppSettings();
  if (parsed.data.instruction.length > settings.maxRevisionChars) {
    return NextResponse.json(
      {
        error: `Instruksi revisi melebihi batas Admin (${parsed.data.instruction.length.toLocaleString("id-ID")} / ${settings.maxRevisionChars.toLocaleString("id-ID")} karakter).`,
      },
      { status: 400 }
    );
  }

  const model =
    user.role === "ADMIN" && parsed.data.model
      ? parsed.data.model
      : settings.defaultAiModel;
  const fallbackModels = resolveActiveFallbackChain(
    model,
    settings.syncedModelsJson,
    settings.enabledFallbackModelsJson
  );

  try {
    const result = await aiProvider.reviseInteractive({
      title: project.title,
      extractedText: project.extractedText,
      currentHtml: activeVersion.htmlContent,
      instruction: parsed.data.instruction,
      recentMessages: project.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      model,
      fallbackModels,
    });

    const nextVersionNumber = (project.versions[0]?.versionNumber ?? 0) + 1;

    const saved = await prisma.$transaction(async (tx) => {
      const version = await tx.projectVersion.create({
        data: {
          projectId: project.id,
          versionNumber: nextVersionNumber,
          instruction: parsed.data.instruction,
          htmlContent: result.html,
          modelUsed: result.modelUsed,
        },
      });

      await tx.revisionMessage.createMany({
        data: [
          {
            projectId: project.id,
            role: "USER",
            content: parsed.data.instruction,
            versionId: version.id,
          },
          {
            projectId: project.id,
            role: "ASSISTANT",
            content: `${result.summary} (Tersimpan sebagai v${nextVersionNumber})`,
            versionId: version.id,
          },
        ],
      });

      await tx.aiUsageLog.create({
        data: {
          userId: user.id,
          projectId: project.id,
          action: "REVISE",
          model: result.modelUsed,
          promptTokens: result.promptTokens ?? null,
          outputTokens: result.outputTokens ?? null,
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

    const nextQuota = await getQuotaStatus(user.id, user.role);

    return NextResponse.json({
      version: saved.version,
      project: saved.project,
      quota: nextQuota,
    });
  } catch (err) {
    console.error("Revise AI error:", err);
    const message =
      err instanceof Error ? err.message : "Gagal merevisi web interaktif dengan AI.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
