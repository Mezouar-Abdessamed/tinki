import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  DEFAULT_PUBLIC_APP_ORIGIN,
  profileDecorationQueryKey,
  verifiedBadgeColorQueryKey,
} from "../src/lib/profile-query-keys";
import { SOCIAL_PLATFORM_KEYS, SOCIAL_PLATFORMS } from "../src/lib/social-platforms";
import * as profileValidation from "../src/lib/profile-validation";
import * as profileDecorations from "../src/lib/profile-decorations";
import * as verifiedBadge from "../src/lib/verified-badge";
import * as profiles from "../src/lib/profiles";

describe("bundle-split-32 lightweight shared modules", () => {
  it("keeps social-platforms.ts completely dependency-free", () => {
    const src = readFileSync(resolve("src/lib/social-platforms.ts"), "utf8");
    expect(src).not.toMatch(/^\s*import\s/m);
    expect(SOCIAL_PLATFORMS).toHaveLength(16);
    expect(SOCIAL_PLATFORM_KEYS).toEqual(SOCIAL_PLATFORMS.map((p) => p.key));
  });

  it("keeps profile-query-keys.ts completely dependency-free", () => {
    const src = readFileSync(resolve("src/lib/profile-query-keys.ts"), "utf8");
    expect(src).not.toMatch(/^\s*import\s/m);
    expect(DEFAULT_PUBLIC_APP_ORIGIN).toBe("https://tinki-my.ai.studio");
    expect(profileDecorationQueryKey("abc")).toEqual(["profile-decoration", "abc"]);
    expect(profileDecorationQueryKey(null)).toEqual(["profile-decoration", ""]);
    expect(verifiedBadgeColorQueryKey("abc")).toEqual(["verified-badge-color", "abc"]);
    expect(verifiedBadgeColorQueryKey(undefined)).toEqual(["verified-badge-color", ""]);
  });

  it("preserves identical re-exports from original modules", () => {
    expect(profileValidation.SOCIAL_PLATFORMS).toBe(SOCIAL_PLATFORMS);
    expect(profileValidation.SOCIAL_PLATFORM_KEYS).toBe(SOCIAL_PLATFORM_KEYS);
    expect(profiles.DEFAULT_PUBLIC_APP_ORIGIN).toBe(DEFAULT_PUBLIC_APP_ORIGIN);
    expect(profileDecorations.profileDecorationQueryKey).toBe(profileDecorationQueryKey);
    expect(verifiedBadge.verifiedBadgeColorQueryKey).toBe(verifiedBadgeColorQueryKey);
  });

  it("imports re-exported query key helpers into local scope for runtime hooks", () => {
    const decorationsSrc = readFileSync(resolve("src/lib/profile-decorations.ts"), "utf8");
    const badgeSrc = readFileSync(resolve("src/lib/verified-badge.ts"), "utf8");

    expect(decorationsSrc).toMatch(
      /import\s*\{[^}]*\bprofileDecorationQueryKey\b[^}]*\}\s*from\s*["']@\/lib\/profile-query-keys["']/,
    );
    expect(decorationsSrc).not.toMatch(/export\s*\{\s*profileDecorationQueryKey\s*\}\s*from/);
    expect(badgeSrc).toMatch(
      /import\s*\{[^}]*\bverifiedBadgeColorQueryKey\b[^}]*\}\s*from\s*["']@\/lib\/profile-query-keys["']/,
    );
    expect(badgeSrc).not.toMatch(/export\s*\{\s*verifiedBadgeColorQueryKey\s*\}\s*from/);
  });

  it("keeps root and username route loaders decoupled from heavy validation/icon/rest modules", () => {
    const rootSrc = readFileSync(resolve("src/routes/__root.tsx"), "utf8");
    const usernameSrc = readFileSync(resolve("src/routes/$username.tsx"), "utf8");
    const dashboardSrc = readFileSync(resolve("src/routes/dashboard.tsx"), "utf8");
    const indexSrc = readFileSync(resolve("src/routes/index.tsx"), "utf8");

    expect(rootSrc).toContain("@/lib/profile-query-keys");
    expect(rootSrc).not.toContain("@/lib/profiles");
    expect(usernameSrc).toContain("@/lib/profile-query-keys");
    expect(dashboardSrc).not.toMatch(/^import .* from "@\/lib\/social-link-settings"/m);
    expect(dashboardSrc).not.toMatch(/^import .* from "@\/lib\/profiles"/m);
    expect(indexSrc).toContain("@/lib/social-platforms");
    expect(indexSrc).not.toContain("@/lib/profile-validation");
  });
});
