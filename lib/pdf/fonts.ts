import "server-only";
import path from "node:path";
import { Font } from "@react-pdf/renderer";

// Noto Sans (open font licence) has the ₹ sign, which the PDF built-in fonts do not.
const fontDir = path.join(process.cwd(), "lib/pdf/fonts");
Font.register({
  family: "Noto",
  fonts: [
    { src: path.join(fontDir, "NotoSans-Regular.ttf") },
    { src: path.join(fontDir, "NotoSans-Bold.ttf"), fontWeight: "bold" },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

/** Images for PDFs: the PDF library reads only PNG/JPEG, while photos are stored as WebP. */
export async function pdfImage(url: string | null, maxSide = 600): Promise<Buffer | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const sharp = (await import("sharp")).default;
    return await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(maxSide, maxSide, { fit: "inside" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    return null;
  }
}
