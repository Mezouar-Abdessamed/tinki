import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  computeDisabledUntilMs,
  DEFAULT_PUBLIC_PAGE_STATUS,
  getEffectivePublicPageStatus,
  getNextPublicPageStatusExpiryDelayMs,
  isPublicPageCurrentlyDisabled,
  MAX_TIMEOUT_DELAY_MS,
  normalizePublicPageStatus,
} from "../src/lib/public-page-status-logic";
import {
  buildLoadedPublicProfileMeta,
  normalizeRestProfileRecord,
} from "../src/lib/public-profile-bundle";

describe("public page visibility status", () => {
  it("defaults to enabled when document is absent or invalid", () => {
    expect(normalizePublicPageStatus(null)).toEqual(DEFAULT_PUBLIC_PAGE_STATUS);
    expect(normalizePublicPageStatus(undefined)).toEqual(DEFAULT_PUBLIC_PAGE_STATUS);
    expect(normalizePublicPageStatus({ enabled: true, disabled_until: 9999999 })).toEqual(
      DEFAULT_PUBLIC_PAGE_STATUS,
    );
    expect(isPublicPageCurrentlyDisabled(DEFAULT_PUBLIC_PAGE_STATUS, 1_000)).toBe(false);
  });

  it("blocks visitors indefinitely or until the scheduled expiration passes", () => {
    const now = 1_700_000_000_000;
    const indefinite = normalizePublicPageStatus({ enabled: false, disabled_until: null });
    expect(isPublicPageCurrentlyDisabled(indefinite, now)).toBe(true);
    expect(isPublicPageCurrentlyDisabled(indefinite, now + 100_000_000)).toBe(true);

    const timed = normalizePublicPageStatus({ enabled: false, disabled_until: now + 60_000 });
    expect(isPublicPageCurrentlyDisabled(timed, now)).toBe(true);
    expect(isPublicPageCurrentlyDisabled(timed, now + 59_999)).toBe(true);
    expect(isPublicPageCurrentlyDisabled(timed, now + 60_000)).toBe(false);
  });

  it("computes presets and validates custom future timestamps", () => {
    const now = Date.parse("2026-12-30T12:00:00Z");
    expect(computeDisabledUntilMs("indefinite", undefined, now)).toEqual({
      ok: true,
      disabledUntil: null,
    });
    expect(computeDisabledUntilMs("1h", undefined, now)).toEqual({
      ok: true,
      disabledUntil: now + 3_600_000,
    });
    expect(computeDisabledUntilMs("24h", undefined, now)).toEqual({
      ok: true,
      disabledUntil: now + 86_400_000,
    });
    expect(computeDisabledUntilMs("7d", undefined, now)).toEqual({
      ok: true,
      disabledUntil: now + 7 * 86_400_000,
    });

    expect(computeDisabledUntilMs("custom", "", now).ok).toBe(false);
    expect(computeDisabledUntilMs("custom", "2026-12-29T12:00", now).ok).toBe(false);
    expect(computeDisabledUntilMs("custom", "2035-01-01T12:00", now).ok).toBe(false);
    const validCustom = computeDisabledUntilMs("custom", "2026-12-31T12:00:00Z", now);
    expect(validCustom).toEqual({
      ok: true,
      disabledUntil: Date.parse("2026-12-31T12:00:00Z"),
    });
  });

  it("masks OG metadata and strips links when the public page is disabled", () => {
    const now = Date.parse("2026-12-30T12:00:00Z");
    const profile = normalizeRestProfileRecord("uid-1", {
      username: "alice",
      display_name: "Alice Private",
      bio: "Secret bio text",
    });

    const meta = buildLoadedPublicProfileMeta(
      {
        profile,
        customLinks: [
          {
            id: "l-1",
            profile_id: "uid-1",
            name: "Website",
            url: "https://example.com",
            icon: "globe",
            enabled: true,
            position: 0,
            link_type: "link",
            created_at: new Date(now).toISOString(),
            updated_at: new Date(now).toISOString(),
          },
        ],
        socialLinkSettings: [],
        decoration: { iconId: "star", iconColor: "#112233" },
        verifiedBadgeColor: "#38BDF8",
        publicPageStatus: { enabled: false, disabledUntil: now + 60_000 },
      },
      [],
      "https://tinki-my.ai.studio",
      now,
    );

    expect(meta.title).toBe("Page unavailable — Tinki");
    expect(meta.description).not.toContain("Secret bio text");
    expect(meta.title).not.toContain("Alice Private");
    expect(meta.ogImageUrl).toContain("/api/og/tinki.jpg");
    expect(meta.bundle?.customLinks).toEqual([]);
    expect(meta.bundle?.decoration).toEqual({ iconId: null, iconColor: null });
  });

  it("keeps profiles 57-field schema untouched, enforces rules, and cleans up on account deletion", () => {
    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    expect(rules).toContain("return data.keys().size() == 57");
    expect(rules).toContain("match /public_page_status/{userId}");
    expect(rules).toContain("function isValidPublicPageStatus(data, userId)");

    const repo = readFileSync(resolve(process.cwd(), "src/lib/firestore-repository.ts"), "utf8");
    expect(repo).toContain('doc(db, "public_page_status", uid)');

    const rest = readFileSync(
      resolve(process.cwd(), "src/server/firestore-public-rest.server.ts"),
      "utf8",
    );
    expect(rest).toContain("remainingPaths.push(`public_page_status/${uid}`);");
  });

  it("computes real-time expiry delays and flips expired statuses back to enabled", () => {
    const now = 1_700_000_000_000;
    expect(getNextPublicPageStatusExpiryDelayMs(DEFAULT_PUBLIC_PAGE_STATUS, now)).toBeNull();
    expect(
      getNextPublicPageStatusExpiryDelayMs({ enabled: false, disabledUntil: null }, now),
    ).toBeNull();
    expect(
      getNextPublicPageStatusExpiryDelayMs({ enabled: false, disabledUntil: now + 5_000 }, now),
    ).toBe(5_000);
    expect(
      getNextPublicPageStatusExpiryDelayMs(
        { enabled: false, disabledUntil: now + MAX_TIMEOUT_DELAY_MS + 10_000 },
        now,
      ),
    ).toBe(MAX_TIMEOUT_DELAY_MS);
    expect(
      getNextPublicPageStatusExpiryDelayMs({ enabled: false, disabledUntil: now - 1 }, now),
    ).toBe(0);

    expect(
      getEffectivePublicPageStatus({ enabled: false, disabledUntil: now + 5_000 }, now),
    ).toEqual({ enabled: false, disabledUntil: now + 5_000 });
    expect(getEffectivePublicPageStatus({ enabled: false, disabledUntil: now }, now)).toEqual(
      DEFAULT_PUBLIC_PAGE_STATUS,
    );
    expect(getEffectivePublicPageStatus({ enabled: false, disabledUntil: null }, now)).toEqual({
      enabled: false,
      disabledUntil: null,
    });
  });

  it("wires live onSnapshot sync and avoids caching empty child queries on disabled SSR load", () => {
    const hook = readFileSync(resolve(process.cwd(), "src/lib/public-page-status.ts"), "utf8");
    expect(hook).toContain("onSnapshot(");
    expect(hook).toContain("visibilitychange");
    expect(hook).toContain("window.setTimeout");

    const page = readFileSync(resolve(process.cwd(), "src/routes/$username.tsx"), "utf8");
    expect(page).toContain("if (!isBundleDisabled)");
    expect(page).toContain("pageStatusQuery.isDisabled");
    expect(page).toContain("isLoadingReenabledContent");
  });
});
