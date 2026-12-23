import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build untuk tes E2E memakai folder sendiri supaya tidak bentrok dengan `pnpm dev`.
  distDir: process.env.E2E_BUILD ? ".next-e2e" : ".next",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;