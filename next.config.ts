import type { NextConfig } from "next";
import worldMapAsset from "./data/world-map-asset.json";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/api/v1/public/climate-risk": ["./data/climate/heat-snapshot.json"],
  },
  outputFileTracingExcludes: {
    "/**": [
      "./data/evaluation/**/*", "./scripts/evaluation/**/*", "./.local-tools/**/*",
      "./.env*", "./**/.env*", "./.git/**/*", "./docs/**/*", "./tests/**/*",
      "./data/wechat/state/**/*", "./data/wechat/locks/**/*",
    ],
    "/api/v1/public/climate-risk": ["./data/climate/evidence/**/*"],
  },
  async headers() {
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "X-DNS-Prefetch-Control", value: "off" },
    ];
    if (process.env.NODE_ENV === "production") {
      headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" });
    }
    return [
      { source: "/(.*)", headers },
      { source: worldMapAsset.src, headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
