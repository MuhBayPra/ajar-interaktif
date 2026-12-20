import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const createInviteSchema = z.object({
  code: z.string().trim().min(4).max(32).optional(),
  label: z.string().trim().max(80).optional(),
  maxUses: z.number().int().min(1).max(1000).default(30),
  expiresAt: z.string().datetime().nullable().optional(),
});

function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let part = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    part += chars[bytes[i] % chars.length];
  }
  return `GURU-${part}`;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const invites = await prisma.inviteCode.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json({ invites });
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data kode undangan tidak valid." },
      { status: 400 }
    );
  }

  const code = (parsed.data.code || generateInviteCode())
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");

  if (code.length < 4) {
    return NextResponse.json(
      { error: "Kode undangan minimal 4 karakter huruf/angka." },
      { status: 400 }
    );
  }

  const existing = await prisma.inviteCode.findUnique({ where: { code } });
  if (existing) {
    return NextResponse.json(
      { error: "Kode undangan tersebut sudah ada." },
      { status: 409 }
    );
  }

  const invite = await prisma.inviteCode.create({
    data: {
      code,
      label: parsed.data.label || null,
      maxUses: parsed.data.maxUses,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      createdById: admin.id,
    },
  });

  return NextResponse.json({ invite }, { status: 201 });
}
