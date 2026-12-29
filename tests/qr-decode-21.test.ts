import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildQrDecodeCacheKey,
  getQrDecodeDimensions,
  QR_DECODE_PASSES,
  setBoundedCacheEntry,
} from "../src/lib/qr-decode-logic";
import { clearQrAssetCache, imageUrlToDataUrl } from "../src/lib/qr-render";
import { DEFAULT_QR_SETTINGS } from "../src/lib/qr-settings";

describe("2.1 qr-decode-logic", () => {
  it("keeps the 5-pass readability matrix ordered from crisp/small to soft/large", () => {
    expect(QR_DECODE_PASSES).toEqual([
      { size: 600, blur: 0 },
      { size: 600, blur: 1 },
      { size: 600, blur: 2 },
      { size: 1000, blur: 2 },
      { size: 1000, blur: 3.5 },
    ]);
  });

  it("builds distinct cache keys for every visual setting and avatar variation", () => {
    const base = buildQrDecodeCacheKey("https://tinki.app/u", DEFAULT_QR_SETTINGS);
    expect(buildQrDecodeCacheKey("https://tinki.app/other", DEFAULT_QR_SETTINGS)).not.toBe(base);
    expect(
      buildQrDecodeCacheKey("https://tinki.app/u", {
        ...DEFAULT_QR_SETTINGS,
        foregroundColor: "#111111",
      }),
    ).not.toBe(base);
    expect(
      buildQrDecodeCacheKey("https://tinki.app/u", {
        ...DEFAULT_QR_SETTINGS,
        margin: DEFAULT_QR_SETTINGS.margin + 1,
      }),
    ).not.toBe(base);
    expect(
      buildQrDecodeCacheKey("https://tinki.app/u", DEFAULT_QR_SETTINGS, {
        url: "https://example.com/a.png",
        fallback: "A",
      }),
    ).not.toBe(base);
  });

  it("preserves natural aspect ratio for QR images with overlapping avatars", () => {
    expect(getQrDecodeDimensions(600, 600, 600)).toEqual({ width: 600, height: 600 });
    expect(getQrDecodeDimensions(600, 600, 680)).toEqual({ width: 600, height: 680 });
    expect(getQrDecodeDimensions(1000, 200, 220)).toEqual({ width: 1000, height: 1100 });
    expect(getQrDecodeDimensions(600, 0, 0)).toEqual({ width: 600, height: 600 });
  });

  it("evicts least-recently-used entries when cache exceeds limit", () => {
    const cache = new Map<string, number>();
    setBoundedCacheEntry(cache, "a", 1, 2);
    setBoundedCacheEntry(cache, "b", 2, 2);
    // Refresh "a" so "b" becomes the oldest
    setBoundedCacheEntry(cache, "a", 10, 2);
    setBoundedCacheEntry(cache, "c", 3, 2);
    expect([...cache.entries()]).toEqual([
      ["a", 10],
      ["c", 3],
    ]);
  });
});

describe("2.1 QR asset data URL caching", () => {
  const originalFetch = globalThis.fetch;
  const originalFileReader = globalThis.FileReader;

  afterEach(() => {
    clearQrAssetCache();
    globalThis.fetch = originalFetch;
    globalThis.FileReader = originalFileReader;
    vi.restoreAllMocks();
  });

  it("returns data URLs immediately without calling fetch", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    const dataUrl = "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=";
    expect(await imageUrlToDataUrl(dataUrl)).toBe(dataUrl);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("caches fetched asset data URLs and evicts failed fetches so retries succeed", async () => {
    class FakeFileReader {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.result = "data:image/svg+xml;base64,T0s=";
        this.onload?.();
      }
    }
    globalThis.FileReader = FakeFileReader as unknown as typeof FileReader;

    let attempts = 0;
    const fetchSpy = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) {
        return { ok: false, status: 503 } as Response;
      }
      return {
        ok: true,
        status: 200,
        blob: async () => new Blob(["<svg/>"], { type: "image/svg+xml" }),
      } as Response;
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await expect(imageUrlToDataUrl("/assets/tinki-qr-logo.svg")).rejects.toThrow("503");

    // Retrying after a failed fetch must try again and then cache both concurrent/subsequent calls.
    const [first, second] = await Promise.all([
      imageUrlToDataUrl("/assets/tinki-qr-logo.svg"),
      imageUrlToDataUrl("/assets/tinki-qr-logo.svg"),
    ]);
    const third = await imageUrlToDataUrl("/assets/tinki-qr-logo.svg");

    expect(first).toBe("data:image/svg+xml;base64,T0s=");
    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

describe("2.1 off-main-thread QR decode boundaries", () => {
  const rootDir = resolve(import.meta.dirname, "..");

  it("moves jsQR out of static qr-decode imports into a module Web Worker without PNG round-trips", () => {
    const decodeSrc = readFileSync(resolve(rootDir, "src/lib/qr-decode.ts"), "utf8");
    const workerSrc = readFileSync(resolve(rootDir, "src/lib/qr-decode.worker.ts"), "utf8");
    const hookSrc = readFileSync(resolve(rootDir, "src/hooks/use-qr-readability.ts"), "utf8");

    expect(decodeSrc).not.toMatch(/^\s*import\s+[\s\S]*?from\s+["']jsqr["']/m);
    expect(decodeSrc).not.toContain("renderQrPng");
    expect(decodeSrc).toContain("renderQrSvgImage");
    expect(decodeSrc).toContain("./qr-decode.worker.ts");
    expect(decodeSrc).toContain("signal");

    expect(workerSrc).toContain('import jsQR from "jsqr"');
    expect(workerSrc).toContain('inversionAttempts: "attemptBoth"');

    expect(hookSrc).toContain("new AbortController()");
    expect(hookSrc).toContain("controller.abort()");
    expect(hookSrc).toContain("signal: controller.signal");
  });
});
