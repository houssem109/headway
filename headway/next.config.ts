import type { NextConfig } from "next";

function resolveBackendUrl() {
  const configured = process.env.BACKEND_URL?.trim().replace(/\/$/, "");
  if (configured) {
    return configured;
  }

  if (process.env.VERCEL) {
    return "https://headway-y0og.onrender.com";
  }

  return "http://localhost:4000";
}

const backendUrl = resolveBackendUrl();

const nextConfig: NextConfig = {
  experimental: {
    proxyTimeout: 120_000,
  },
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${backendUrl}/:path*`,
      },
    ];
  },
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
