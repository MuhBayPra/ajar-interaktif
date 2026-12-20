import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { extractDocumentText } from "@/lib/extractors";

export async function POST(request: Request) {
  const user = await requireAuth();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Pilih file materi/RPP terlebih dahulu." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const result = await extractDocumentText(buffer, file.name, file.type);

    return NextResponse.json({
      fileName: file.name,
      ...result,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Gagal membaca dokumen. Pastikan file tidak rusak atau terkunci password.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
