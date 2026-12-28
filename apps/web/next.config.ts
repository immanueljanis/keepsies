import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  transpilePackages: ["@keepsies/core"],
  experimental: { agentUpgrade: false, proxyTimeout: 90_000 },
};

export default nextConfig;
