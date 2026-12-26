import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { AR } from "@/lib/i18n-ar";
import { DE } from "@/lib/i18n-de";
import { ES } from "@/lib/i18n-es";
import { FR } from "@/lib/i18n-fr";
import { normalizeProfileDecoration } from "@/lib/profile-decorations";
import {
  getProfileIconById,
  getProfileIconPackForId,
  isValidProfileIconId,
  LEGACY_ICON_ALIASES,
  normalizeProfileIconId,
  normalizeProfilePatternColor,
  PROFILE_ICON_PACKS,
  PROFILE_PATTERN_ICON_IDS,
  PROFILE_PATTERN_ICONS,
  PROFILE_PATTERN_SLOTS,
  PROFILE_PATTERN_SLOTS_COMPACT,
  PROFILE_PATTERN_SLOTS_COVER,
  PROFILE_PATTERN_TINTS,
} from "@/lib/profile-icon-packs";

describe("profile icon packs", () => {
  it("defines 8 themed packs with 369 unique URL-safe icon IDs backed by static SVGs", () => {
    expect(PROFILE_ICON_PACKS).toHaveLength(8);
    const idSet = new Set(PROFILE_PATTERN_ICON_IDS);
    expect(idSet.size).toBe(PROFILE_PATTERN_ICONS.length);
    expect(PROFILE_PATTERN_ICONS.length).toBe(369);

    for (const pack of PROFILE_ICON_PACKS) {
      expect(pack.icons.length).toBeGreaterThanOrEqual(24);
      expect(isValidProfileIconId(pack.coverIcon)).toBe(true);
      for (const icon of pack.icons) {
        expect(icon.id).toMatch(/^[a-z0-9-]+$/);
        expect(icon.id.length).toBeLessThanOrEqual(48);
        expect(icon.pack).toBe(pack.id);
        expect(icon.url).toMatch(/^\/icons\/profile-packs\/[a-z0-9/-]+\.svg$/);
        expect(getProfileIconById(icon.id)?.label).toBe(icon.label);
        expect(getProfileIconPackForId(icon.id)).toBe(pack.id);

        const diskPath = path.join(process.cwd(), "public", icon.url);
        expect(existsSync(diskPath), `Missing SVG file: ${icon.url}`).toBe(true);
        const svg = readFileSync(diskPath, "utf8");
        expect(svg).toContain("<svg");
        expect(svg).not.toMatch(/<script|onload=|onerror=|currentColor/i);
      }
    }

    const creditsPath = path.join(process.cwd(), "public/icons/profile-packs/CREDITS.txt");
    expect(existsSync(creditsPath)).toBe(true);
    const credits = readFileSync(creditsPath, "utf8");
    expect(credits).toContain("game-icons.net");
    expect(credits).toContain("CC BY 3.0");
    expect(credits).toContain("Microsoft Corporation");
    expect(credits).toContain("MIT License");
  });

  it("normalizes icon IDs, legacy aliases, hex tint colors, and Firestore decorations safely", () => {
    expect(normalizeProfileIconId("  SCARY-FANGS ")).toBe("scary-fangs");
    expect(normalizeProfileIconId("  CATS-GRIN ")).toBe("cats-cat-happy");
    expect(normalizeProfileIconId("unknown-icon")).toBeNull();
    expect(normalizeProfileIconId(null)).toBeNull();

    for (const [legacyId, targetId] of Object.entries(LEGACY_ICON_ALIASES)) {
      expect(
        normalizeProfileIconId(legacyId),
        `Legacy alias "${legacyId}" should resolve to valid icon "${targetId}"`,
      ).toBe(targetId);
    }

    expect(normalizeProfilePatternColor("#38bdf8")).toBe("#38BDF8");
    expect(normalizeProfilePatternColor(" #fb7185 ")).toBe("#FB7185");
    expect(normalizeProfilePatternColor("red")).toBeNull();
    expect(normalizeProfilePatternColor("#123")).toBeNull();

    expect(
      normalizeProfileDecoration({
        icon_id: "bold-bat",
        icon_color: "#c084fc",
      }),
    ).toEqual({
      iconId: "scary-evil-bat",
      iconColor: "#C084FC",
    });

    expect(
      normalizeProfileDecoration({
        icon_id: "not-real",
        icon_color: "#ffffff",
      }),
    ).toEqual({
      iconId: null,
      iconColor: null,
    });
  });

  it("keeps all scatter slots within visible card bounds and includes Auto tint first", () => {
    expect(PROFILE_PATTERN_TINTS[0]?.color).toBeNull();
    for (const list of [
      PROFILE_PATTERN_SLOTS,
      PROFILE_PATTERN_SLOTS_COVER,
      PROFILE_PATTERN_SLOTS_COMPACT,
    ]) {
      expect(list.length).toBeGreaterThanOrEqual(8);
      for (const slot of list) {
        expect(slot.x).toBeGreaterThan(0);
        expect(slot.x).toBeLessThan(100);
        expect(slot.y).toBeGreaterThan(0);
        expect(slot.y).toBeLessThan(100);
        expect(slot.size).toBeGreaterThanOrEqual(12);
        expect(slot.size).toBeLessThanOrEqual(32);
        expect(slot.opacity).toBeGreaterThan(0);
        expect(slot.opacity).toBeLessThanOrEqual(1);
      }
    }
  });

  it("provides translations for all picker strings across FR, ES, DE, and AR", () => {
    const keys = [
      "Profile icons",
      "Pick an icon pack glyph to float softly around your avatar on your public card.",
      "Icon packs",
      "Icon tint",
      "Custom icon tint",
      "Custom color",
      "Custom",
      "Auto",
      "None",
      "Search icons…",
      "Search icons",
      "No icons match",
      "Icon credits",
      ...PROFILE_ICON_PACKS.map((p) => p.label),
    ];
    for (const dict of [FR, ES, DE, AR]) {
      for (const key of keys) {
        expect(dict[key], `Missing translation for "${key}"`).toBeTruthy();
      }
    }
  });
});
