import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  // The dev badge sits on top of the phone tab bar.
  devIndicators: false,
  transpilePackages: ["@keepsies/core"],
  experimental: { agentUpgrade: false, proxyTimeout: 90_000 },
};

export default nextConfig;
