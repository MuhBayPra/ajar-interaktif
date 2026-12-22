import { getAppSettings, prisma } from "@/lib/db";
import type { CreditPeriod, UserRole } from "@prisma/client";

export interface QuotaStatus {
  used: number;
  limit: number;
  usedToday: number;
  dailyLimit: number;
  remaining: number;
  period: CreditPeriod;
  unlimited: boolean;
  allowed: boolean;
}

export function getStartOfTodayJakarta(): Date {
  // Asia/Jakarta is UTC+7 with no DST
  const now = new Date();
  const jakartaMs = now.getTime() + 7 * 60 * 60 * 1000;
  const jakartaDate = new Date(jakartaMs);
  jakartaDate.setUTCHours(0, 0, 0, 0);
  return new Date(jakartaDate.getTime() - 7 * 60 * 60 * 1000);
}

export async function getQuotaStatus(
  userId: string,
  role: UserRole
): Promise<QuotaStatus> {
  const [settings, userRecord] = await Promise.all([
    getAppSettings(),
    prisma.user.findUnique({
      where: { id: userId },
      select: { customCreditLimit: true },
    }),
  ]);

  const period: CreditPeriod = settings.creditPeriod;
  const used = await prisma.aiUsageLog.count({
    where:
      period === "TOTAL"
        ? { userId }
        : { userId, createdAt: { gte: getStartOfTodayJakarta() } },
  });

  const unlimited = role === "ADMIN";
  const effectiveLimit =
    userRecord?.customCreditLimit !== null && userRecord?.customCreditLimit !== undefined
      ? userRecord.customCreditLimit
      : settings.dailyGenerationLimit;

  const remaining = unlimited ? 9999 : Math.max(0, effectiveLimit - used);
  const allowed = unlimited || used < effectiveLimit;

  return {
    used,
    limit: effectiveLimit,
    usedToday: used,
    dailyLimit: effectiveLimit,
    remaining,
    period,
    unlimited,
    allowed,
  };
}
