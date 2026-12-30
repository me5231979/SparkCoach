import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@spark/core", "@spark/db", "@spark/ai"],
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
  // Studio sends text read in the browser (notes, .md, captions) with the draft request; files go via Blob.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ] },
      { source: "/invite/:path*", headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
      ] },
    ];
  },
};

export default config;
