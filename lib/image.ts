// Browser-only: shrink an image before uploading, to stay within free storage.

type Options = { maxSide: number; maxBytes: number };

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Returns a WebP (or JPEG on browsers that cannot write WebP) no larger than maxBytes where possible. */
export async function compressImage(file: File, { maxSide, maxBytes }: Options) {
  const bitmap = await createImageBitmap(file);
  let side = Math.min(maxSide, Math.max(bitmap.width, bitmap.height));

  for (;;) {
    const scale = side / Math.max(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    let type = "image/webp";
    // Older iPhones silently produce PNG when asked for WebP.
    const probe = await toBlob(canvas, type, 0.85);
    if (!probe || probe.type !== type) {
      type = "image/jpeg";
      // JPEG has no transparency: paint white behind the picture.
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await toBlob(canvas, type, quality);
      if (!blob) throw new Error("Could not process the image");
      if (blob.size <= maxBytes || (quality === 0.55 && side <= 600)) {
        return { blob, type, ext: type === "image/webp" ? "webp" : "jpg" };
      }
    }
    side = Math.round(side * 0.75);
  }
}
