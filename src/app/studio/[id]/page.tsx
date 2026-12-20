import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export const dynamic = "force-dynamic";

export default async function ProjectStudioPage({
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
        versions: { orderBy: { versionNumber: "desc" } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    }),
  ]);

  if (!project) notFound();

  const serialized = {
    ...project,
    versions: project.versions.map((v) => ({
      ...v,
      createdAt: v.createdAt.toISOString(),
    })),
    messages: project.messages.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    })),
  };

  return (
    <StudioWorkspace
      initialProject={serialized}
      defaultModel={settings.defaultAiModel}
    />
  );
}
