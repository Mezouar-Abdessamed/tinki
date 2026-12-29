import type { QrAvatar } from "@/lib/qr-render";
import type { QrSettings } from "@/lib/qr-settings";

export interface QrDecodePass {
  size: number;
  blur: number;
}

/**
 * A phone camera never sees perfectly crisp pixels: optics soften the image and
 * bridge the gaps between stylised dots. Scanning a lightly blurred copy is a
 * fairer test of real-world scannability than a pixel-perfect one, so we try a
 * few sizes and softness levels before calling a design unreadable.
 */
export const QR_DECODE_PASSES: ReadonlyArray<QrDecodePass> = [
  { size: 600, blur: 0 },
  { size: 600, blur: 1 },
  { size: 600, blur: 2 },
  { size: 1000, blur: 2 },
  { size: 1000, blur: 3.5 },
];

export const QR_DECODE_CACHE_LIMIT = 24;

export function buildQrDecodeCacheKey(
  value: string,
  settings: QrSettings,
  avatar?: QrAvatar,
): string {
  return [
    value,
    settings.foregroundColor,
    settings.backgroundColor,
    settings.margin,
    settings.errorCorrection,
    settings.moduleShape,
    settings.eyeShape,
    avatar?.url ?? "",
    avatar?.fallback ?? "",
  ].join("\u0000");
}

export function getQrDecodeDimensions(
  targetWidth: number,
  naturalWidth: number,
  naturalHeight: number,
): { width: number; height: number } {
  if (naturalWidth > 0 && naturalHeight > 0) {
    return {
      width: targetWidth,
      height: Math.max(targetWidth, Math.ceil((targetWidth * naturalHeight) / naturalWidth)),
    };
  }
  return { width: targetWidth, height: targetWidth };
}

export function setBoundedCacheEntry<K, V>(
  cache: Map<K, V>,
  key: K,
  value: V,
  limit = QR_DECODE_CACHE_LIMIT,
): void {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= limit) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}
