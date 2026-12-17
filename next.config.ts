import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ne pas recréer AGENTS.md à chaque `npm run dev`
  agentRules: false,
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
