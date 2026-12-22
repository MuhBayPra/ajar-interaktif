import { NextResponse } from "next/server";
import { getCurrentUser, isGoogleOAuthConfigured } from "@/lib/auth";
import { getAppSettings, prisma } from "@/lib/db";
import { getQuotaStatus } from "@/lib/quota";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [user, settings, userCount] = await Promise.all([
      getCurrentUser(),
      getAppSettings(),
      prisma.user.count(),
    ]);

    const quota = user ? await getQuotaStatus(user.id, user.role) : null;

    return NextResponse.json({
      user,
      quota,
      app: {
        appName: settings.appName,
        registrationMode: settings.registrationMode,
        defaultAiModel: settings.defaultAiModel,
        dailyGenerationLimit: settings.dailyGenerationLimit,
        creditPeriod: settings.creditPeriod,
        maxPromptChars: settings.maxPromptChars,
        maxRevisionChars: settings.maxRevisionChars,
        maxMaterialChars: settings.maxMaterialChars,
        googleOAuthEnabled: isGoogleOAuthConfigured(),
        isFirstUser: userCount === 0,
      },
    });
  } catch (err) {
    console.error("Auth me error:", err);
    return NextResponse.json({ error: "Gagal memuat informasi sesi." }, { status: 500 });
  }
}
