import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

import {
  buildOgCardBackdropSvg,
  buildOgCardForegroundSvg,
  buildOgDefaultCardSvg,
  buildOgTheme,
  computeOgCardGeometry,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  sanitizeHexColor,
  type OgCardGeometry,
  type OgImageFormat,
  type OgProfileInput,
} from "@/lib/og-image-logic";

const ALLOWED_PRESETS = new Set([
  "/presets/floral.svg",
  "/presets/geometric.svg",
  "/presets/clouds.svg",
]);

const DEFAULT_CARD_CACHE_LIMIT = 16;
const defaultCardCache = new Map<string, Promise<Buffer>>();
const presetFileCache = new Map<string, Promise<Buffer | null>>();
const maskSvgCache = new Map<string, Buffer>();

type RawLayer = {
  data: Buffer;
  info: sharp.OutputInfo;
};

function rememberBounded<K, V>(
  cache: Map<K, Promise<V>>,
  key: K,
  pending: Promise<V>,
  limit: number,
): Promise<V> {
  if (cache.size >= limit && !cache.has(key)) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  const tracked = pending.catch((err) => {
    if (cache.get(key) === tracked) cache.delete(key);
    throw err;
  });
  cache.set(key, tracked);
  return tracked;
}

function getCandidatePublicDirs(): string[] {
  const dirs = new Set<string>();
  const cwd = process.cwd();
  dirs.add(path.resolve(cwd, "public"));
  dirs.add(path.resolve(cwd, ".output", "public"));
  dirs.add(path.resolve(cwd, "..", "public"));
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    dirs.add(path.resolve(here, "../../public"));
    dirs.add(path.resolve(here, "../public"));
    dirs.add(path.resolve(here, "public"));
  } catch {
    // ignore if import.meta.url is unavailable
  }
  return Array.from(dirs);
}

async function renderSvgWithBundledFonts(
  svg: string,
  width: number,
  height: number,
): Promise<Buffer> {
  // Load the 2.64 MB embedded font module lazily so regular SSR pages and
  // text-free profile OG cards never pull it into the main server bundle.
  const { getEmbeddedOgFontBuffers } = await import("./og-fonts.server");
  const fontBuffers = getEmbeddedOgFontBuffers();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: {
      // Disable OS font lookup so dev and minimal production containers behave identically.
      loadSystemFonts: false,
      fontBuffers,
      defaultFontFamily: "Noto Sans",
      sansSerifFamily: "Noto Sans",
      serifFamily: "DejaVu Serif",
      monospaceFamily: "JetBrains Mono",
    },
  });
  const rendered = resvg.render();
  const png = Buffer.from(rendered.asPng());
  if (rendered.width !== width || rendered.height !== height) {
    return await sharp(png).resize(width, height).png({ compressionLevel: 6 }).toBuffer();
  }
  return png;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = sanitizeHexColor(hex, "#FFFFFF");
  return {
    r: Number.parseInt(safe.slice(1, 3), 16),
    g: Number.parseInt(safe.slice(3, 5), 16),
    b: Number.parseInt(safe.slice(5, 7), 16),
  };
}

function getCircleMaskSvg(size: number): Buffer {
  const key = `circle:${size}`;
  let mask = maskSvgCache.get(key);
  if (!mask) {
    const r = size / 2;
    mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r}" fill="#FFFFFF" /></svg>`,
    );
    maskSvgCache.set(key, mask);
  }
  return mask;
}

function getTopRoundedMaskSvg(width: number, height: number, radius: number): Buffer {
  const key = `cover:${width}x${height}:${radius}`;
  let mask = maskSvgCache.get(key);
  if (!mask) {
    mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="M0,${radius} A${radius},${radius} 0 0 1 ${radius},0 L${width - radius},0 A${radius},${radius} 0 0 1 ${width},${radius} L${width},${height} L0,${height} Z" fill="#FFFFFF" /></svg>`,
    );
    maskSvgCache.set(key, mask);
  }
  return mask;
}

async function readSafePublicFile(relativeUrl: string): Promise<Buffer | null> {
  const cached = presetFileCache.get(relativeUrl);
  if (cached) return cached;

  const pending = (async () => {
    const cleanRel = relativeUrl.replace(/^\/+/, "");
    for (const root of getCandidatePublicDirs()) {
      try {
        const resolved = path.resolve(root, cleanRel);
        if (!resolved.startsWith(`${root}${path.sep}`)) continue;
        return await fsp.readFile(resolved);
      } catch {
        continue;
      }
    }
    return null;
  })();

  return rememberBounded(presetFileCache, relativeUrl, pending, ALLOWED_PRESETS.size + 4);
}

async function makeCircularAvatarLayer(
  avatarBytes: Buffer,
  size: number,
): Promise<RawLayer | null> {
  try {
    return await sharp(avatarBytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(size, size, { fit: "cover", position: "center" })
      .ensureAlpha()
      .composite([{ input: getCircleMaskSvg(size), blend: "dest-in" }])
      .raw()
      .toBuffer({ resolveWithObject: true });
  } catch {
    return null;
  }
}

async function makeRoundedCoverBannerLayer(
  coverBytes: Buffer,
  geom: OgCardGeometry,
  xPct = 50,
  yPct = 50,
): Promise<RawLayer | null> {
  try {
    const dstW = geom.cardW;
    const dstH = geom.coverH;
    const meta = await sharp(coverBytes, { limitInputPixels: 40_000_000 }).rotate().metadata();
    const srcW = meta.width ?? dstW;
    const srcH = meta.height ?? dstH;

    const scale = Math.max(dstW / srcW, dstH / srcH);
    const resizedW = Math.max(dstW, Math.round(srcW * scale));
    const resizedH = Math.max(dstH, Math.round(srcH * scale));
    const fx = Math.max(0, Math.min(100, Number.isFinite(xPct) ? xPct : 50)) / 100;
    const fy = Math.max(0, Math.min(100, Number.isFinite(yPct) ? yPct : 50)) / 100;
    const left = Math.max(0, Math.min(resizedW - dstW, Math.round((resizedW - dstW) * fx)));
    const top = Math.max(0, Math.min(resizedH - dstH, Math.round((resizedH - dstH) * fy)));

    return await sharp(coverBytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(resizedW, resizedH, { fit: "fill" })
      .extract({ left, top, width: dstW, height: dstH })
      .ensureAlpha()
      .composite([{ input: getTopRoundedMaskSvg(dstW, dstH, geom.cardRx), blend: "dest-in" }])
      .raw()
      .toBuffer({ resolveWithObject: true });
  } catch {
    return null;
  }
}

async function makePageBackgroundLayer(
  bgBytes: Buffer,
  mode: string | null | undefined,
  baseColor: string,
): Promise<RawLayer | null> {
  try {
    const bgRgb = hexToRgb(baseColor);
    if (mode === "repeat") {
      const tile = await sharp(bgBytes, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize(260, 260, { fit: "inside", withoutEnlargement: true })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      return await sharp({
        create: {
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          channels: 4,
          background: { ...bgRgb, alpha: 1 },
        },
      })
        .composite([
          {
            input: tile.data,
            raw: {
              width: tile.info.width,
              height: tile.info.height,
              channels: tile.info.channels,
            },
            tile: true,
          },
        ])
        .raw()
        .toBuffer({ resolveWithObject: true });
    }

    return await sharp(bgBytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT, { fit: "cover", position: "center" })
      .flatten({ background: bgRgb })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
  } catch {
    return null;
  }
}

export interface OgRenderAssets {
  avatarBytes?: Buffer | null;
  coverBytes?: Buffer | null;
  pageBackgroundBytes?: Buffer | null;
  pageBackgroundPresetPath?: string | null;
  pageBackgroundImageMode?: string | null;
}

async function composeOgCardSharp(
  input: OgProfileInput,
  avatarBytesOrAssets?: Buffer | OgRenderAssets | null,
): Promise<sharp.Sharp> {
  const assets: OgRenderAssets =
    avatarBytesOrAssets && Buffer.isBuffer(avatarBytesOrAssets)
      ? { avatarBytes: avatarBytesOrAssets }
      : (avatarBytesOrAssets ?? {});

  const coverSource =
    assets.coverBytes && assets.coverBytes.byteLength > 0 ? assets.coverBytes : null;
  const pageBgSource =
    assets.pageBackgroundBytes && assets.pageBackgroundBytes.byteLength > 0
      ? assets.pageBackgroundBytes
      : assets.pageBackgroundPresetPath && ALLOWED_PRESETS.has(assets.pageBackgroundPresetPath)
        ? await readSafePublicFile(assets.pageBackgroundPresetPath)
        : null;

  const theme = buildOgTheme(input);
  const preGeom = computeOgCardGeometry({
    ...input,
    hasCoverPhoto: Boolean(coverSource),
  });

  const [circularAvatar, coverBanner, pageBgLayer] = await Promise.all([
    assets.avatarBytes && assets.avatarBytes.byteLength > 0
      ? makeCircularAvatarLayer(assets.avatarBytes, preGeom.avatarSize)
      : Promise.resolve(null),
    coverSource
      ? makeRoundedCoverBannerLayer(
          coverSource,
          preGeom,
          input.coverPhotoX ?? 50,
          input.coverPhotoY ?? 50,
        )
      : Promise.resolve(null),
    pageBgSource
      ? makePageBackgroundLayer(pageBgSource, assets.pageBackgroundImageMode, theme.bgStart)
      : Promise.resolve(null),
  ]);

  const finalInput: OgProfileInput = {
    ...input,
    hasCoverPhoto: Boolean(coverBanner),
    hasAvatarPhoto: Boolean(circularAvatar),
    hasPageBackgroundImage: Boolean(pageBgLayer),
  };
  const geom = computeOgCardGeometry(finalInput);

  // Backdrop has zero text — sharp renders gradients and <feDropShadow> crisply.
  const backdropSvg = Buffer.from(buildOgCardBackdropSvg(finalInput, geom));
  // Foreground is pure vector paths (zero <text> nodes) — sharp rasterizes it in tens
  // of milliseconds without parsing 11 embedded TTF fonts on every request.
  const foregroundSvg = Buffer.from(buildOgCardForegroundSvg(finalInput, geom));

  const layers: sharp.OverlayOptions[] = [{ input: backdropSvg, left: 0, top: 0 }];

  if (coverBanner) {
    layers.push({
      input: coverBanner.data,
      raw: {
        width: coverBanner.info.width,
        height: coverBanner.info.height,
        channels: coverBanner.info.channels,
      },
      left: geom.cardX,
      top: geom.cardY,
    });
  }
  if (circularAvatar) {
    layers.push({
      input: circularAvatar.data,
      raw: {
        width: circularAvatar.info.width,
        height: circularAvatar.info.height,
        channels: circularAvatar.info.channels,
      },
      left: geom.avatarX,
      top: geom.avatarY,
    });
  }
  layers.push({ input: foregroundSvg, left: 0, top: 0 });

  if (pageBgLayer) {
    return sharp(pageBgLayer.data, {
      raw: {
        width: pageBgLayer.info.width,
        height: pageBgLayer.info.height,
        channels: pageBgLayer.info.channels,
      },
    }).composite(layers);
  }

  return sharp({
    create: {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite(layers);
}

export async function renderOgCardPng(
  input: OgProfileInput,
  avatarBytesOrAssets?: Buffer | OgRenderAssets | null,
): Promise<Buffer> {
  const pipeline = await composeOgCardSharp(input, avatarBytesOrAssets);
  return await pipeline.png({ compressionLevel: 6 }).toBuffer();
}

export async function renderOgDefaultCardPng(hostLabel?: string): Promise<Buffer> {
  const cacheKey = `png:${hostLabel ?? ""}`;
  const cached = defaultCardCache.get(cacheKey);
  if (cached) return cached;

  const pending = (async () => {
    const svg = buildOgDefaultCardSvg(hostLabel);
    return await renderSvgWithBundledFonts(svg, OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT);
  })();
  return rememberBounded(defaultCardCache, cacheKey, pending, DEFAULT_CARD_CACHE_LIMIT);
}

/**
 * Encodes a rendered 1200×630 PNG card into the requested output format.
 * High-quality mozjpeg with 4:4:4 chroma subsampling keeps vector edges sharp while
 * staying compact enough for WhatsApp and Telegram to render the full-width banner.
 */
export async function encodeOgOutput(pngBuffer: Buffer, format: OgImageFormat): Promise<Buffer> {
  if (format === "png") return pngBuffer;
  return await sharp(pngBuffer)
    .flatten({ background: { r: 11, g: 18, b: 32 } })
    .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

export async function renderOgCardImage(
  input: OgProfileInput,
  avatarBytesOrAssets?: Buffer | OgRenderAssets | null,
  format: OgImageFormat = "jpeg",
): Promise<Buffer> {
  const pipeline = await composeOgCardSharp(input, avatarBytesOrAssets);
  if (format === "png") {
    return await pipeline.png({ compressionLevel: 6 }).toBuffer();
  }
  return await pipeline
    .flatten({ background: { r: 11, g: 18, b: 32 } })
    .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

export async function renderOgDefaultCardImage(
  hostLabel?: string,
  format: OgImageFormat = "jpeg",
): Promise<Buffer> {
  if (format === "png") return await renderOgDefaultCardPng(hostLabel);

  const cacheKey = `jpeg:${hostLabel ?? ""}`;
  const cached = defaultCardCache.get(cacheKey);
  if (cached) return cached;

  const pending = (async () => {
    const png = await renderOgDefaultCardPng(hostLabel);
    return await encodeOgOutput(png, "jpeg");
  })();
  return rememberBounded(defaultCardCache, cacheKey, pending, DEFAULT_CARD_CACHE_LIMIT);
}

/** Clears in-memory OG default card and preset caches (used by tests). */
export function clearOgRenderCaches(): void {
  defaultCardCache.clear();
  presetFileCache.clear();
}
