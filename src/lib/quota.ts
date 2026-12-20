import { getAppSettings, prisma } from "@/lib/db";
import type { UserRole } from "@prisma/client";

export interface QuotaStatus {
  usedToday: number;
  dailyLimit: number;
  remaining: number;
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
  const [settings, usedToday] = await Promise.all([
    getAppSettings(),
    prisma.aiUsageLog.count({
      where: {
        userId,
        createdAt: { gte: getStartOfTodayJakarta() },
      },
    }),
  ]);

  const unlimited = role === "ADMIN";
  const dailyLimit = settings.dailyGenerationLimit;
  const remaining = unlimited ? 9999 : Math.max(0, dailyLimit - usedToday);
  const allowed = unlimited || usedToday < dailyLimit;

  return {
    usedToday,
    dailyLimit,
    remaining,
    unlimited,
    allowed,
  };
}
