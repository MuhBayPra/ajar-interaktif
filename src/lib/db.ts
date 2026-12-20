import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function getAppSettings() {
  return prisma.appSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      appName: process.env.NEXT_PUBLIC_APP_NAME || "AjarInteraktif",
      registrationMode: "OPEN",
      dailyGenerationLimit: 20,
      defaultAiModel: process.env.GEMINI_DEFAULT_MODEL || "gemini-2.5-flash",
    },
  });
}
