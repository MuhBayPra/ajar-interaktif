import { NextResponse } from "next/server";
import { z } from "zod";
import { getAppSettings, prisma } from "@/lib/db";
import { createSessionCookie, hashPassword } from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(180),
  password: z.string().min(8, "Password minimal 8 karakter.").max(128),
  inviteCode: z.string().trim().max(64).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pendaftaran tidak valid." },
        { status: 400 }
      );
    }

    const { name, email, password, inviteCode } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Email tersebut sudah terdaftar. Silakan masuk." },
        { status: 409 }
      );
    }

    const settings = await getAppSettings();
    const passwordHash = await hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const userCount = await tx.user.count();
      const isFirstUser = userCount === 0;

      if (!isFirstUser && settings.registrationMode === "INVITE_ONLY") {
        const normalizedCode = (inviteCode || "").trim().toUpperCase();
        if (!normalizedCode) {
          throw new Error("INVITE_REQUIRED");
        }
        const invite = await tx.inviteCode.findUnique({
          where: { code: normalizedCode },
        });
        if (!invite || !invite.isActive) {
          throw new Error("INVITE_INVALID");
        }
        if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
          throw new Error("INVITE_EXPIRED");
        }
        if (invite.usedCount >= invite.maxUses) {
          throw new Error("INVITE_EXHAUSTED");
        }
        await tx.inviteCode.update({
          where: { id: invite.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: isFirstUser ? "ADMIN" : "TEACHER",
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      return { user, isFirstUser };
    });

    await createSessionCookie(result.user.id, request);

    return NextResponse.json(
      {
        user: result.user,
        isFirstAdmin: result.isFirstUser,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "INVITE_REQUIRED") {
        return NextResponse.json(
          { error: "Pendaftaran saat ini memerlukan Kode Undangan dari Admin." },
          { status: 400 }
        );
      }
      if (err.message === "INVITE_INVALID") {
        return NextResponse.json(
          { error: "Kode undangan tidak ditemukan atau sudah dinonaktifkan." },
          { status: 400 }
        );
      }
      if (err.message === "INVITE_EXPIRED") {
        return NextResponse.json(
          { error: "Kode undangan sudah kedaluwarsa." },
          { status: 400 }
        );
      }
      if (err.message === "INVITE_EXHAUSTED") {
        return NextResponse.json(
          { error: "Kuota penggunaan kode undangan sudah habis." },
          { status: 400 }
        );
      }
    }
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mendaftarkan akun." },
      { status: 500 }
    );
  }
}
