import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAppSettings, prisma } from "@/lib/db";
import { createSessionCookie, isGoogleOAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", request.url));
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const savedState = cookieStore.get("ajar_oauth_state")?.value;
  const inviteCodeCookie = cookieStore.get("ajar_oauth_invite")?.value;

  cookieStore.set("ajar_oauth_state", "", { maxAge: 0, path: "/" });
  cookieStore.set("ajar_oauth_invite", "", { maxAge: 0, path: "/" });

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(new URL("/login?error=oauth_state", request.url));
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/$/, "");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_token", request.url));
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL("/login?error=oauth_token", request.url));
    }

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_profile", request.url));
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
      email_verified?: boolean;
    };

    if (!profile.email || !profile.sub || profile.email_verified === false) {
      return NextResponse.redirect(new URL("/login?error=oauth_email", request.url));
    }

    const email = profile.email.toLowerCase();
    let user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      if (!user.isActive) {
        return NextResponse.redirect(new URL("/login?error=account_disabled", request.url));
      }
      if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { googleId: profile.sub },
        });
      }
    } else {
      const settings = await getAppSettings();
      const created = await prisma.$transaction(async (tx) => {
        const count = await tx.user.count();
        const isFirstUser = count === 0;

        if (!isFirstUser && settings.registrationMode === "INVITE_ONLY") {
          const codeUpper = (inviteCodeCookie || "").trim().toUpperCase();
          if (!codeUpper) throw new Error("INVITE_REQUIRED");
          const invite = await tx.inviteCode.findUnique({ where: { code: codeUpper } });
          if (
            !invite ||
            !invite.isActive ||
            (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) ||
            invite.usedCount >= invite.maxUses
          ) {
            throw new Error("INVITE_INVALID");
          }
          await tx.inviteCode.update({
            where: { id: invite.id },
            data: { usedCount: { increment: 1 } },
          });
        }

        return tx.user.create({
          data: {
            email,
            name: profile.name || email.split("@")[0],
            googleId: profile.sub,
            role: isFirstUser ? "ADMIN" : "TEACHER",
            isActive: true,
          },
        });
      });
      user = created;
    }

    await createSessionCookie(user.id, request);
    return NextResponse.redirect(new URL("/dashboard", baseUrl));
  } catch (err) {
    if (err instanceof Error && (err.message === "INVITE_REQUIRED" || err.message === "INVITE_INVALID")) {
      return NextResponse.redirect(new URL("/register?error=invite_required", request.url));
    }
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
  }
}
