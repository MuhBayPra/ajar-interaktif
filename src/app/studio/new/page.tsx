import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings } from "@/lib/db";
import { getQuotaStatus } from "@/lib/quota";
import { Navbar } from "@/components/Navbar";
import { StudioSetupForm } from "@/components/StudioSetupForm";

export const dynamic = "force-dynamic";

export default async function NewStudioPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [settings, quota] = await Promise.all([
    getAppSettings(),
    getQuotaStatus(user.id, user.role),
  ]);

  return (
    <div className="min-h-dvh bg-[#FAF9F5]">
      <Navbar appName={settings.appName} user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
          Buat Media Pembelajaran Interaktif Baru
        </h1>
        <p className="mt-1 mb-6 text-sm text-[#57534E]">
          Unggah materi atau RPP Anda, sesuaikan prompt lengkap, dan biarkan AI menghasilkan web
          pembelajaran interaktif siap dibagikan ke siswa.
        </p>
        <StudioSetupForm
          defaultModel={settings.defaultAiModel}
          limits={{
            maxPromptChars: settings.maxPromptChars,
            maxMaterialChars: settings.maxMaterialChars,
          }}
          quota={quota}
        />
      </main>
    </div>
  );
}
