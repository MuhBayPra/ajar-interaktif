import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  maxUses: z.number().int().min(1).max(1000).optional(),
  label: z.string().trim().max(80).nullable().optional(),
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
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data pembaruan tidak valid." }, { status: 400 });
  }

  try {
    const invite = await prisma.inviteCode.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ invite });
  } catch {
    return NextResponse.json({ error: "Kode undangan tidak ditemukan." }, { status: 404 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    await prisma.inviteCode.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Kode undangan tidak ditemukan." }, { status: 404 });
  }
}
