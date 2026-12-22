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
      dailyGenerationLimit: 10,
      creditPeriod: "DAILY",
      maxPromptChars: 4000,
      maxRevisionChars: 1000,
      maxMaterialChars: 15000,
      defaultAiModel: process.env.GEMINI_DEFAULT_MODEL || "auto",
    },
  });
}
