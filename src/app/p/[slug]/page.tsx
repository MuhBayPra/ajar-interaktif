import { Link2Off } from "lucide-react";
import { prisma } from "@/lib/db";
import { wrapInteractiveHtml } from "@/lib/sandbox/edubridge";
import { StudentPlayer } from "@/components/StudentPlayer";

export const dynamic = "force-dynamic";

export default async function PublicStudentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      versions: { orderBy: { versionNumber: "desc" } },
    },
  });

  if (!project || project.status !== "PUBLISHED" || !project.isLinkActive) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#FAF9F5] px-4 py-12 text-center">
        <div className="max-w-md rounded-2xl border border-[#E7E5E0] bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F1EB] text-[#78716C]">
            <Link2Off className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#1C1917]">
            {project ? "Tautan Sedang Dinonaktifkan" : "Tautan Tidak Ditemukan"}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            {project
              ? `Media pembelajaran "${project.title}" saat ini ditutup oleh guru. Silakan hubungi guru Anda jika merasa ini sebuah kekeliruan.`
              : "Periksa kembali alamat tautan atau QR Code yang dibagikan oleh guru Anda."}
          </p>
        </div>
      </main>
    );
  }

  const activeVersion =
    project.versions.find((v) => v.id === project.activeVersionId) ?? project.versions[0];

  if (!activeVersion) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#FAF9F5] px-4 py-12 text-center">
        <div className="max-w-md rounded-2xl border border-[#E7E5E0] bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#1C1917]">Konten Belum Tersedia</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Media ini belum memiliki versi konten aktif.
          </p>
        </div>
      </main>
    );
  }

  prisma.project
    .update({ where: { id: project.id }, data: { viewCount: { increment: 1 } } })
    .catch(() => {});

  const wrappedHtml = wrapInteractiveHtml(activeVersion.htmlContent, {
    title: project.title,
  });

  return (
    <StudentPlayer
      slug={project.slug}
      project={{
        title: project.title,
        subject: project.subject,
        gradeLevel: project.gradeLevel,
        requireStudentInfo: project.requireStudentInfo,
      }}
      wrappedHtml={wrappedHtml}
    />
  );
}
