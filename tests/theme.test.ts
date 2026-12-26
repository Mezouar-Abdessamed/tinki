import { describe, expect, it } from "vitest";

import {
  ACCENT_COLOR_OPTIONS,
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_THEME_PREFERENCE,
  isLightAccentColor,
  normalizeAccentColor,
  normalizeThemePreference,
  resolveTheme,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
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
});
