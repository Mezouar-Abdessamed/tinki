import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  clearOgRenderCaches,
  renderOgDefaultCardImage,
  renderOgDefaultCardPng,
} from "../src/server/og-image.server";

describe("2.3 OG server lazy fonts, caching, and zero-copy sharp layers", () => {
  const rootDir = resolve(import.meta.dirname, "..");

  afterEach(() => {
    clearOgRenderCaches();
  });

  it("lazily imports og-fonts.server and uses raw sharp layers instead of intermediate PNGs", () => {
    const src = readFileSync(resolve(rootDir, "src/server/og-image.server.ts"), "utf8");
    expect(src).not.toMatch(/^\s*import\s+[\s\S]*?from\s+["']\.\/og-fonts\.server["']/m);
    expect(src).toContain('await import("./og-fonts.server")');
    expect(src).toContain(".raw()");
    expect(src).toContain("resolveWithObject: true");
    expect(src).toContain("presetFileCache");
    expect(src).toContain("defaultCardCache");
    expect(src).toContain("maskSvgCache");
  });

  it("caches rendered default OG cards per host label and format", async () => {
    const firstPng = await renderOgDefaultCardPng("tinki-test.example");
    const secondPng = await renderOgDefaultCardPng("tinki-test.example");
    expect(secondPng).toBe(firstPng);

    const firstJpg = await renderOgDefaultCardImage("tinki-test.example", "jpeg");
    const secondJpg = await renderOgDefaultCardImage("tinki-test.example", "jpeg");
    expect(secondJpg).toBe(firstJpg);

    clearOgRenderCaches();
    const rebuiltPng = await renderOgDefaultCardPng("tinki-test.example");
    expect(rebuiltPng.equals(firstPng)).toBe(true);
    expect(rebuiltPng).not.toBe(firstPng);
  });
});
