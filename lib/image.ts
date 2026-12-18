// Browser-only photo helper (BRIEF 8): downscale to at most 1280px on the long
// side and re-encode as JPEG in a canvas. Re-encoding drops EXIF data,
// including location. The photo stays in memory; nothing is stored.
import { MAX_IMAGE_BYTES } from "./limits";

export type ImageErrorCode = "decode_failed" | "encode_failed" | "too_large";

export class ImageError extends Error {
  readonly code: ImageErrorCode;
  constructor(code: ImageErrorCode) {
    super(`Image error: ${code}`);
    this.name = "ImageError";
    this.code = code;
  }
}

/**
 * Size to draw at so the longer side is at most maxSide. Never upscales.
 * Keeps the aspect ratio and returns whole pixels of at least 1.
 */
export function targetSize(
  width: number,
  height: number,
  maxSide = 1280,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!(longest > 0)) return { width: 1, height: 1 };
  const scale = Math.min(1, maxSide / longest);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Base64 without the "data:...;base64," prefix. */
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to <img>, which some browsers decode more formats with.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageError("decode_failed");
  }
}

/**
 * Downscale and re-encode a photo as JPEG. Throws ImageError with code
 * "decode_failed", "encode_failed" or "too_large" (over 4 MB after encoding).
 */
export async function downscaleToJpeg(
  file: File | Blob,
  maxSide = 1280,
  quality = 0.8,
): Promise<{ base64: string; bytes: number }> {
  const image = await decode(file);
  try {
    const size = targetSize(image.width, image.height, maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ImageError("encode_failed");
    ctx.drawImage(image.source, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) throw new ImageError("encode_failed");
    if (blob.size > MAX_IMAGE_BYTES) throw new ImageError("too_large");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { base64: toBase64(bytes), bytes: bytes.length };
  } finally {
    image.close();
  }
}
