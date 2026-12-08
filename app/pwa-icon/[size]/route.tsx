import { ImageResponse } from "next/og";

/** App icon (maroon tile with a gold gem), drawn on demand: /pwa-icon/192, /pwa-icon/512. */
export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = raw === "512" ? 512 : raw === "180" ? 180 : 192;
  const maskable = new URL(req.url).searchParams.has("maskable");
  const gem = Math.round(size * (maskable ? 0.42 : 0.56));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #8a2533, #5c1620)",
          borderRadius: maskable ? 0 : size * 0.22,
        }}
      >
        <svg width={gem} height={gem} viewBox="0 0 24 24" fill="none" stroke="#e8b84a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h12l4 6-10 13L2 9Z" fill="#e8b84a" fillOpacity="0.18" />
          <path d="M11 3 8 9l4 13 4-13-3-6" />
          <path d="M2 9h20" />
        </svg>
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
  );
}
