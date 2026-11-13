import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    // Warnings (e.g. hooks deps) should not block production deploys
    ignoreDuringBuilds: false,
  },
};

export default nextConfig;
