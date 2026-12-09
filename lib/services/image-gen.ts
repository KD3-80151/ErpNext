import "server-only";

// AI "on model" / lifestyle photos, behind an interface so the provider can be swapped later
// (Replicate, fal.ai, an own GPU…). Turned on with ENABLE_GEN_AI.

export type AiStyle = "on_model" | "hand" | "lifestyle";

export const AI_STYLES: { id: AiStyle; label: string; hint: string }[] = [
  { id: "on_model", label: "On a model", hint: "Necklace, earrings, mangalsutra, pendant" },
  { id: "hand", label: "On a hand", hint: "Ring, bangle, bracelet" },
  { id: "lifestyle", label: "Lifestyle", hint: "In a velvet jewellery box, soft light" },
];

export interface ImageGenService {
  readonly name: string;
  /** Returns a new picture (any image type) made from the product photo. */
  generate(input: { image: Buffer; mime: string; style: AiStyle; itemTitle: string }): Promise<{ image: Buffer; mime: string }>;
}

const KEEP_DESIGN =
  "The jewellery must stay EXACTLY as in the input photo: same design, shape, proportions, metal colour, stones and engraving. " +
  "Do not add, remove, redesign or restyle any part of the jewellery. Photorealistic, high-end catalogue photography, square 1:1 image.";

function prompt(style: AiStyle, itemTitle: string) {
  const what = `this piece of jewellery (${itemTitle})`;
  switch (style) {
    case "on_model":
      return `Show ${what} worn by an elegant Indian woman model, close-up from the shoulders up, neutral outfit, soft studio light, softly blurred plain background. ${KEEP_DESIGN}`;
    case "hand":
      return `Show ${what} worn on a graceful Indian woman's hand and wrist, close-up, soft natural light, softly blurred neutral background. ${KEEP_DESIGN}`;
    default:
      return `Show ${what} placed in an open luxury velvet jewellery box on a marble table, soft window light, shallow depth of field. ${KEEP_DESIGN}`;
  }
}

/** Google Gemini image model (key from https://aistudio.google.com). */
class GeminiImageGen implements ImageGenService {
  readonly name = "Gemini";
  constructor(
    private apiKey: string,
    private model: string,
  ) {}

  async generate({ image, mime, style, itemTitle }: { image: Buffer; mime: string; style: AiStyle; itemTitle: string }) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt(style, itemTitle) }, { inline_data: { mime_type: mime, data: image.toString("base64") } }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
      signal: AbortSignal.timeout(120_000),
    });
    const body = (await res.json().catch(() => null)) as {
      error?: { message?: string; status?: string };
      candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType: string }; inline_data?: { data: string; mime_type: string } }[] } }[];
    } | null;
    if (!res.ok) {
      const why = body?.error?.status === "RESOURCE_EXHAUSTED" ? "The free daily limit at Google is used up. Try again tomorrow." : body?.error?.message;
      throw new Error(why || `Gemini error ${res.status}`);
    }
    for (const part of body?.candidates?.[0]?.content?.parts ?? []) {
      const d = part.inlineData ?? (part.inline_data && { data: part.inline_data.data, mimeType: part.inline_data.mime_type });
      if (d?.data) return { image: Buffer.from(d.data, "base64"), mime: d.mimeType || "image/png" };
    }
    throw new Error("The AI did not return a picture. Try another style or photo.");
  }
}

/** Test mode (ENABLE_GEN_AI=mock): makes a tinted copy locally, so the screens can be tried without a key. */
class MockImageGen implements ImageGenService {
  readonly name = "Test mode";
  async generate({ image, style }: { image: Buffer; mime: string; style: AiStyle; itemTitle: string }) {
    const sharp = (await import("sharp")).default;
    const size = 1024;
    const label = `TEST MODE · ${AI_STYLES.find((s) => s.id === style)?.label ?? style}`;
    const overlay = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%" fill="#7a1f2b" opacity="0.18"/>` +
        `<rect x="24" y="${size - 92}" width="${size - 48}" height="64" rx="18" fill="#000" opacity="0.55"/>` +
        `<text x="50%" y="${size - 50}" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#fff">${label}</text></svg>`,
    );
    const out = await sharp(image).resize(size, size, { fit: "cover" }).composite([{ input: overlay }]).png().toBuffer();
    return { image: out, mime: "image/png" };
  }
}

export type GenAiConfig = { enabled: boolean; dailyLimit: number; service: ImageGenService | null; problem: string | null };

export function genAiConfig(): GenAiConfig {
  const flag = (process.env.ENABLE_GEN_AI ?? "").trim().toLowerCase();
  const dailyLimit = Math.max(1, Math.min(500, Number(process.env.GEN_AI_DAILY_LIMIT) || 20));
  if (flag === "mock") return { enabled: true, dailyLimit, service: new MockImageGen(), problem: null };
  if (flag !== "true" && flag !== "1") return { enabled: false, dailyLimit, service: null, problem: null };
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { enabled: true, dailyLimit, service: null, problem: "GEMINI_API_KEY is not set." };
  return { enabled: true, dailyLimit, service: new GeminiImageGen(key, process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image"), problem: null };
}
