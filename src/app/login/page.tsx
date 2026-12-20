import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { getCurrentUser, isGoogleOAuthConfigured } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: "Login Google belum dikonfigurasi di server.",
  oauth_state: "Sesi login Google kedaluwarsa. Silakan coba kembali.",
  oauth_token: "Gagal memverifikasi otorisasi Google.",
  oauth_profile: "Gagal mengambil profil akun Google.",
  oauth_email: "Email akun Google belum terverifikasi.",
  account_disabled: "Akun Anda sedang dinonaktifkan oleh Admin.",
  oauth_failed: "Terjadi kesalahan saat masuk dengan Google.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const [settings, userCount, params] = await Promise.all([
    getAppSettings(),
    prisma.user.count(),
    searchParams,
  ]);

  const initialError = params.error ? ERROR_MESSAGES[params.error] || "Gagal masuk." : undefined;

  return (
    <AuthForm
      mode="login"
      appName={settings.appName}
      registrationMode={settings.registrationMode}
      googleOAuthEnabled={isGoogleOAuthConfigured()}
      isFirstUser={userCount === 0}
      initialError={initialError}
    />
  );
}
