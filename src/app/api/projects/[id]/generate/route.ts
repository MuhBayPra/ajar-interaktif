import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { resolveActiveFallbackChain } from "@/lib/ai/models";
import { aiProvider } from "@/lib/ai/provider";
import { getQuotaStatus } from "@/lib/quota";

const generateSchema = z.object({
  model: z.string().trim().max(80).optional(),
  overridePrompt: z.string().trim().min(10).max(40000).optional(),
  overrideExtractedText: z.string().max(120000).optional(),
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
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
        select: { versionNumber: true },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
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

  const body = await request.json().catch(() => ({}));
  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter generate tidak valid." },
      { status: 400 }
    );
  }

  const settings = await getAppSettings();
  const model =
    user.role === "ADMIN" && parsed.data.model
      ? parsed.data.model
      : settings.defaultAiModel;
  const teacherPrompt = parsed.data.overridePrompt ?? project.basePrompt;
  const extractedText = parsed.data.overrideExtractedText ?? project.extractedText;

  if (teacherPrompt.length > settings.maxPromptChars) {
    return NextResponse.json(
      {
        error: `Panjang prompt melebihi batas Admin (${teacherPrompt.length.toLocaleString("id-ID")} / ${settings.maxPromptChars.toLocaleString("id-ID")} karakter). Mohon ringkas prompt Anda.`,
      },
      { status: 400 }
    );
  }

  if (extractedText.length > settings.maxMaterialChars) {
    return NextResponse.json(
      {
        error: `Panjang teks materi/RPP melebihi batas Admin (${extractedText.length.toLocaleString("id-ID")} / ${settings.maxMaterialChars.toLocaleString("id-ID")} karakter). Mohon ringkas bagian materi terlebih dahulu.`,
      },
      { status: 400 }
    );
  }

  const fallbackModels = resolveActiveFallbackChain(
    model,
    settings.syncedModelsJson,
    settings.enabledFallbackModelsJson
  );

  try {
    const result = await aiProvider.generateInteractive({
      title: project.title,
      subject: project.subject,
      gradeLevel: project.gradeLevel,
      interactiveType: project.interactiveType,
      extractedText,
      teacherPrompt,
      model,
      fallbackModels,
    });

    const nextVersionNumber = (project.versions[0]?.versionNumber ?? 0) + 1;

    const saved = await prisma.$transaction(async (tx) => {
      const version = await tx.projectVersion.create({
        data: {
          projectId: project.id,
          versionNumber: nextVersionNumber,
          instruction: "Generate awal berdasarkan materi & prompt lengkap",
          htmlContent: result.html,
          modelUsed: result.modelUsed,
        },
      });

      await tx.revisionMessage.createMany({
        data: [
          {
            projectId: project.id,
            role: "USER",
            content: `[Generate v${nextVersionNumber}] ${teacherPrompt.slice(0, 600)}${teacherPrompt.length > 600 ? "..." : ""}`,
            versionId: version.id,
          },
          {
            projectId: project.id,
            role: "ASSISTANT",
            content: `${result.summary} (Versi v${nextVersionNumber} aktif — model: ${result.modelUsed})`,
            versionId: version.id,
          },
        ],
      });

      await tx.aiUsageLog.create({
        data: {
          userId: user.id,
          projectId: project.id,
          action: "GENERATE",
          model: result.modelUsed,
          promptTokens: result.promptTokens ?? null,
          outputTokens: result.outputTokens ?? null,
        },
      });

      const updatedProject = await tx.project.update({
        where: { id: project.id },
        data: {
          basePrompt: teacherPrompt,
          extractedText,
          activeVersionId: version.id,
        },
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
    console.error("Generate AI error:", err);
    const message =
      err instanceof Error ? err.message : "Gagal menghasilkan web interaktif dengan AI.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
