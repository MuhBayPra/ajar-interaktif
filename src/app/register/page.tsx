import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { getCurrentUser, isGoogleOAuthConfigured } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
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

  const initialError =
    params.error === "invite_required"
      ? "Pendaftaran saat ini memerlukan Kode Undangan yang valid dari Admin."
      : undefined;

  return (
    <AuthForm
      mode="register"
      appName={settings.appName}
      registrationMode={settings.registrationMode}
      googleOAuthEnabled={isGoogleOAuthConfigured()}
      isFirstUser={userCount === 0}
      initialError={initialError}
    />
  );
}
