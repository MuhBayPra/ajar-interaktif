import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildSubmissionsCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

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
    select: { id: true, slug: true },
  });

  if (!project) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  const submissions = await prisma.studentSubmission.findMany({
    where: { projectId: id },
    orderBy: { updatedAt: "desc" },
  });

  const csv = buildSubmissionsCsv(submissions);
  const safeName = project.slug.replace(/[^a-z0-9-]/gi, "-");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rekap-${safeName}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
