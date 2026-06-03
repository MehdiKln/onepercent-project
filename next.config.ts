import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [],
    // Allow local images from uploads folder
    unoptimized: false,
  },
};

export default nextConfig;
