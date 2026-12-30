import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tanpa dua setelan ini, `next dev` menulis file AGENTS.md ke proyek.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Semua halaman dijaga auth Firebase di klien, jadi validasi instant-navigation per segmen tidak berlaku.
    instantInsights: { validationLevel: "manual-warning" },
  },
  cacheComponents: true,
  partialPrefetching: true,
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
