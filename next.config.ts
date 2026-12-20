import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["unpdf", "mammoth", "jszip", "bcryptjs", "@prisma/client"],
  eslint: {
    ignoreDuringBuilds: false,
  },
};

export default nextConfig;
