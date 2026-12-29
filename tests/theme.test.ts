import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  ACCENT_COLOR_OPTIONS,
  ACCENT_STORAGE_KEY,
  computeThemeRevealGeometry,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_THEME_PREFERENCE,
  getThemeTransitionOriginFromEvent,
  isLightAccentColor,
  normalizeAccentColor,
  normalizeThemePreference,
  resolveTheme,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  THEME_SWITCH_DURATION_MS,
} from "../src/lib/theme-utils";
import { AR } from "../src/lib/i18n-ar";
import { DE } from "../src/lib/i18n-de";
import { ES } from "../src/lib/i18n-es";
import { FR } from "../src/lib/i18n-fr";

describe("Theme preference utilities", () => {
  it("normalizes supported values and falls back to default on unknown input", () => {
    expect(normalizeThemePreference("light")).toBe("light");
    expect(normalizeThemePreference("dark")).toBe("dark");
    expect(normalizeThemePreference("system")).toBe("system");
    expect(normalizeThemePreference(null)).toBe(DEFAULT_THEME_PREFERENCE);
    expect(normalizeThemePreference(undefined)).toBe(DEFAULT_THEME_PREFERENCE);
    expect(normalizeThemePreference("sepia")).toBe(DEFAULT_THEME_PREFERENCE);
  });

  it("resolves explicit light/dark and tracks system preference when set to system", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dark");
  });

  it("normalizes accent colors and includes both deep and lighter luminous options", () => {
    expect(DEFAULT_ACCENT_COLOR).toBe("sky");
    expect(ACCENT_COLOR_OPTIONS).toHaveLength(8);
    expect(ACCENT_COLOR_OPTIONS.filter((o) => o.tone === "light")).toHaveLength(4);
    expect(ACCENT_COLOR_OPTIONS.filter((o) => o.tone === "deep")).toHaveLength(4);
    expect(normalizeAccentColor("mint")).toBe("mint");
    expect(normalizeAccentColor("amber")).toBe("amber");
    expect(normalizeAccentColor("unknown")).toBe(DEFAULT_ACCENT_COLOR);
    expect(normalizeAccentColor(null)).toBe(DEFAULT_ACCENT_COLOR);
    expect(isLightAccentColor("mint")).toBe(true);
    expect(isLightAccentColor("sky")).toBe(true);
    expect(isLightAccentColor("teal")).toBe(false);
  });

  it("ships a valid pre-hydration init script referencing theme and accent storage keys", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain(ACCENT_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain("data-accent-tone");
    expect(THEME_INIT_SCRIPT).toContain("prefers-color-scheme: dark");
  });

  it("translates all accent color labels across FR, ES, DE, and AR", () => {
    const keys = ["Accent color", "Light", ...ACCENT_COLOR_OPTIONS.map((option) => option.label)];
    for (const dict of [FR, ES, DE, AR]) {
      for (const key of keys) {
        expect(dict[key]?.trim().length, `Missing translation for "${key}"`).toBeGreaterThan(0);
      }
    }
  });

  it("computes circular reveal geometry covering the farthest viewport corner", () => {
    expect(THEME_SWITCH_DURATION_MS).toBeGreaterThanOrEqual(300);

    // Default origin falls back to viewport center
    expect(computeThemeRevealGeometry(1000, 800)).toEqual({
      x: 500,
      y: 400,
      radius: Math.ceil(Math.hypot(500, 400)),
    });

    // Top-right toggle sweeps across full diagonal to bottom-left corner
    expect(computeThemeRevealGeometry(1440, 900, { x: 1400, y: 40 })).toEqual({
      x: 1400,
      y: 40,
      radius: Math.ceil(Math.hypot(1400, 860)),
    });

    // Clamps out-of-bounds origins safely
    expect(computeThemeRevealGeometry(1200, 800, { x: -50, y: 9999 })).toEqual({
      x: 0,
      y: 800,
      radius: Math.ceil(Math.hypot(1200, 800)),
    });
  });

  it("extracts transition origin from pointer clicks and keyboard button center", () => {
    expect(getThemeTransitionOriginFromEvent(null)).toBeNull();
    expect(
      getThemeTransitionOriginFromEvent({
        detail: 1,
        clientX: 120,
        clientY: 45,
        currentTarget: {
          getBoundingClientRect: () => ({ left: 100, top: 20, width: 40, height: 40 }),
        },
      }),
    ).toEqual({ x: 120, y: 45 });

    // Keyboard activation (detail === 0) falls back to element center
    expect(
      getThemeTransitionOriginFromEvent({
        detail: 0,
        clientX: 0,
        clientY: 0,
        currentTarget: {
          getBoundingClientRect: () => ({ left: 100, top: 20, width: 40, height: 40 }),
        },
      }),
    ).toEqual({ x: 120, y: 40 });
  });

  it("wires circular reveal keyframes, reduced-motion opt-out, and ThemeToggle icon morph", () => {
    const css = readFileSync(resolve("src/styles.css"), "utf8");
    const toggle = readFileSync(resolve("src/components/ThemeToggle.tsx"), "utf8");

    expect(css).toContain("@keyframes theme-vt-reveal");
    expect(css).toContain("clip-path: circle(");
    expect(css).toContain("pointer-events: none;");
    expect(css).toContain('data-theme-transition="accent"');
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");

    expect(toggle).toContain("getThemeTransitionOriginFromEvent(event)");
    expect(toggle).toContain("dark:rotate-0 dark:scale-100 dark:opacity-100");
    expect(toggle).toContain("motion-reduce:transition-none");
  });
});
