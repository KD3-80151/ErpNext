import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The PDF library and image converter run on the server as normal Node packages.
  serverExternalPackages: ["@react-pdf/renderer", "sharp"],
  // Ship the invoice fonts with the PDF route when deployed (Vercel). The PDF library also loads
  // its built-in fonts and data files at run time, which the packager cannot see on its own.
  outputFileTracingIncludes: {
    "/billing/[id]/pdf": ["./lib/pdf/fonts/*.ttf", "./node_modules/pdfkit/js/standard-fonts/**", "./node_modules/pdfkit/js/data/**"],
    "/catalogues/[id]/pdf": ["./lib/pdf/fonts/*.ttf", "./node_modules/pdfkit/js/standard-fonts/**", "./node_modules/pdfkit/js/data/**"],
  },
};

export default nextConfig;
