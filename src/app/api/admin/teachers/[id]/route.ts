import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const patchTeacherSchema = z.object({
  customCreditLimit: z.number().int().min(0).max(10000).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data batas kredit guru tidak valid." },
      { status: 400 }
    );
  }

  if (id === admin.id && parsed.data.isActive === false) {
    return NextResponse.json(
      { error: "Admin tidak dapat menonaktifkan akun sendiri." },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.user.update({
      where: { id },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        customCreditLimit: true,
      },
    });
    return NextResponse.json({ teacher: updated });
  } catch {
    return NextResponse.json({ error: "Akun guru tidak ditemukan." }, { status: 404 });
  }
}
