import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { AR } from "../src/lib/i18n-ar";
import { DE } from "../src/lib/i18n-de";
import { ES } from "../src/lib/i18n-es";
import { FR } from "../src/lib/i18n-fr";
import {
  normalizeVerifiedBadgeColor,
  VERIFIED_BADGE_COLLECTION,
  VERIFIED_BADGE_COLOR_PRESETS,
  verifiedBadgeColorQueryKey,
} from "../src/lib/verified-badge";

describe("verified badge color helpers", () => {
  it("normalizes valid 6-digit hex colors to uppercase", () => {
    expect(normalizeVerifiedBadgeColor("#38bdf8")).toBe("#38BDF8");
    expect(normalizeVerifiedBadgeColor("  #a1b2c3 ")).toBe("#A1B2C3");
    expect(normalizeVerifiedBadgeColor("#FFFFFF")).toBe("#FFFFFF");
  });

  it("rejects invalid colors and non-string values", () => {
    expect(normalizeVerifiedBadgeColor(null)).toBeNull();
    expect(normalizeVerifiedBadgeColor(undefined)).toBeNull();
    expect(normalizeVerifiedBadgeColor("")).toBeNull();
    expect(normalizeVerifiedBadgeColor("#fff")).toBeNull();
    expect(normalizeVerifiedBadgeColor("blue")).toBeNull();
    expect(normalizeVerifiedBadgeColor("#1234567")).toBeNull();
    expect(normalizeVerifiedBadgeColor("#GGGGGG")).toBeNull();
    expect(normalizeVerifiedBadgeColor(123456)).toBeNull();
  });

  it("exposes a Default (null) preset and unique valid hex swatches", () => {
    expect(VERIFIED_BADGE_COLOR_PRESETS[0]).toEqual({
      id: "default",
      label: "Default",
      color: null,
    });
    const ids = new Set(VERIFIED_BADGE_COLOR_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(VERIFIED_BADGE_COLOR_PRESETS.length);
    for (const preset of VERIFIED_BADGE_COLOR_PRESETS.slice(1)) {
      expect(preset.color).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("builds stable query keys", () => {
    expect(verifiedBadgeColorQueryKey("user-123")).toEqual(["verified-badge-color", "user-123"]);
    expect(verifiedBadgeColorQueryKey(null)).toEqual(["verified-badge-color", ""]);
  });
});

describe("verified badge color translations", () => {
  const requiredKeys = [
    "Verified badge color",
    "Choose the color of your verified badge on your public profile.",
    "Verified badge color saved",
    "Verified badge color reset",
    "Couldn't save verified badge color",
    "Custom",
    "Custom color",
    ...VERIFIED_BADGE_COLOR_PRESETS.map((p) => p.label),
  ];

  const dicts: Array<[string, Record<string, string>]> = [
    ["ar", AR],
    ["fr", FR],
    ["es", ES],
    ["de", DE],
  ];

  for (const [lang, dict] of dicts) {
    it(`covers all verified badge color keys in ${lang}`, () => {
      for (const key of requiredKeys) {
        expect(dict[key], `missing ${lang} translation for "${key}"`).toBeTruthy();
      }
    });
  }
});

describe("verified_badge_preferences rules and gating", () => {
  it("declares public-get, no-list, owner-only write rules and blueprint entry", () => {
    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    expect(rules).toContain("function isValidVerifiedBadgePreference(data, userId)");
    expect(rules).toContain(`match /${VERIFIED_BADGE_COLLECTION}/{userId}`);
    expect(rules).toMatch(
      /match \/verified_badge_preferences\/\{userId\}[\s\S]*allow get: if isValidId\(userId\);/,
    );
    expect(rules).toMatch(
      /match \/verified_badge_preferences\/\{userId\}[\s\S]*allow list: if false;/,
    );
    expect(rules).toMatch(
      /match \/verified_badge_preferences\/\{userId\}[\s\S]*allow create: if isVerifiedUser\(\)/,
    );
    expect(rules).toMatch(
      /match \/verified_badge_preferences\/\{userId\}[\s\S]*allow update: if isVerifiedUser\(\)/,
    );
    expect(rules).toMatch(
      /match \/verified_badge_preferences\/\{userId\}[\s\S]*allow delete: if isVerifiedUser\(\)/,
    );

    const blueprint = JSON.parse(
      readFileSync(resolve(process.cwd(), "firebase-blueprint.json"), "utf8"),
    ) as { entities: Record<string, unknown>; firestore: Record<string, unknown> };
    expect(blueprint.entities["VerifiedBadgePreference"]).toBeDefined();
    expect(blueprint.firestore[`/${VERIFIED_BADGE_COLLECTION}/{userId}`]).toBeDefined();
  });

  it("gates the Settings picker strictly behind isProfileVerified(profile)", () => {
    const settingsSrc = readFileSync(
      resolve(process.cwd(), "src/routes/dashboard.settings.tsx"),
      "utf8",
    );
    expect(settingsSrc).toMatch(
      /isProfileVerified\(profile\)\s*\?\s*\(\s*<VerifiedBadgeColorPicker\s+profileId=\{profile\.id\}\s*\/>\s*\)\s*:\s*null/,
    );
  });
});
