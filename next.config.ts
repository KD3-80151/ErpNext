import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The PDF library and image converter run on the server as normal Node packages.
  serverExternalPackages: ["@react-pdf/renderer", "sharp"],
  // Ship the invoice fonts with the PDF route when deployed (Vercel).
  outputFileTracingIncludes: { "/billing/[id]/pdf": ["./lib/pdf/fonts/*.ttf"] },
};

export default nextConfig;
