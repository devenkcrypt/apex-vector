import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  // Completely disable dev indicators
  devIndicators: false,
};

export default nextConfig;
