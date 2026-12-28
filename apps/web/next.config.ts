import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@keepsies/core"],
  experimental: { proxyTimeout: 90_000 },
};

export default nextConfig;
