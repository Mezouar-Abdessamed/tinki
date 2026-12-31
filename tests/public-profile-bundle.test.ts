import { describe, expect, it, vi } from "vitest";

import {
  resolveAvatarUrlSync,
  resolveBackgroundUrlSync,
  resolveCoverUrlSync,
} from "../src/lib/profiles";
import {
  buildFallbackPublicProfileMeta,
  buildLoadedPublicProfileMeta,
  normalizeRestCustomLinkRecord,
  normalizeRestProfileRecord,
} from "../src/lib/public-profile-bundle";
import { normalizeSocialLinkSettings } from "../src/lib/social-link-settings";
import { fetchPublicProfileBundleRest } from "../src/server/firestore-public-rest.server";

function firestoreJsonResponse(
  fields: Record<string, unknown>,
  name = "projects/p/databases/d/documents/col/doc",
) {
  return new Response(JSON.stringify({ name, fields }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("public profile bundle & waterfall elimination", () => {
  it("resolves avatar, cover, and background URLs synchronously", () => {
    expect(resolveAvatarUrlSync(null)).toBeNull();
    expect(resolveAvatarUrlSync("user1/avatar.png")).toBe("/media/avatars/user1/avatar.png");
    expect(resolveCoverUrlSync("user1/cover.jpg")).toBe("/media/covers/user1/cover.jpg");

    expect(resolveBackgroundUrlSync("/presets/floral.svg")).toBe("/presets/floral.svg");
    expect(resolveBackgroundUrlSync("https://cdn.example.com/bg.webp")).toBe(
      "https://cdn.example.com/bg.webp",
    );
    expect(resolveBackgroundUrlSync("user12345/bg.mp4")).toBe(
      "/media/backgrounds/user12345/bg.mp4",
    );
    expect(resolveBackgroundUrlSync("../escape.png")).toBeNull();
  });

  it("normalizes REST profile and custom link records to match client SDK shape", () => {
    const profile = normalizeRestProfileRecord("uid_1", {
      username: "abdessamed",
      display_name: "Abdessamed",
      created_at: "2026-12-27T10:00:00.000Z",
    });
    expect(profile.id).toBe("uid_1");
    expect(profile.card_background_type).toBe("default");
    expect(profile.show_qr_button).toBe(true);
    expect(profile.verified).toBe(true);

    const link = normalizeRestCustomLinkRecord("link_1", {
      profile_id: "uid_1",
      name: "Portfolio",
      url: "https://example.com",
      position: "2",
    });
    expect(link.id).toBe("link_1");
    expect(link.enabled).toBe(true);
    expect(link.position).toBe(2);
    expect(link.link_type).toBe("link");
  });

  it("merges partial social link settings with defaults in platform order", () => {
    const merged = normalizeSocialLinkSettings("uid_1", [
      { id: "s1", platform: "github", enabled: false, position: 0 },
      { id: "s2", platform: "instagram", enabled: true, position: 5 },
    ]);
    expect(merged.length).toBeGreaterThanOrEqual(16);
    expect(merged[0]).toMatchObject({
      id: "s1",
      profile_id: "uid_1",
      platform: "github",
      enabled: false,
      position: 0,
    });
    expect(merged.find((item) => item.platform === "instagram")).toMatchObject({
      id: "s2",
      profile_id: "uid_1",
      platform: "instagram",
      enabled: true,
      position: 5,
    });
  });

  it("fetches public profile bundle in one parallel wave after resolving profile", async () => {
    const calls: string[] = [];
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calls.push(url);

      if (url.includes("/documents/usernames/alice")) {
        return firestoreJsonResponse({ owner_id: { stringValue: "uid_alice" } });
      }
      if (url.includes("/documents/profiles/uid_alice:runQuery")) {
        // Determine collection based on order or return structured rows
        const isCustomLinks = calls.filter((c) => c.includes(":runQuery")).length === 1;
        if (isCustomLinks) {
          return new Response(
            JSON.stringify([
              {
                document: {
                  name: "projects/p/databases/d/documents/profiles/uid_alice/custom_links/l1",
                  fields: {
                    profile_id: { stringValue: "uid_alice" },
                    name: { stringValue: "Site" },
                    url: { stringValue: "https://alice.dev" },
                    icon: { stringValue: "globe" },
                    enabled: { booleanValue: true },
                    position: { integerValue: "0" },
                    link_type: { stringValue: "link" },
                    created_at: { timestampValue: "2026-12-27T00:00:00.000Z" },
                    updated_at: { timestampValue: "2026-12-27T00:00:00.000Z" },
                  },
                },
              },
            ]),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify([
            {
              document: {
                name: "projects/p/databases/d/documents/profiles/uid_alice/social_link_settings/s1",
                fields: {
                  profile_id: { stringValue: "uid_alice" },
                  platform: { stringValue: "x" },
                  enabled: { booleanValue: false },
                  position: { integerValue: "0" },
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/documents/profiles/uid_alice")) {
        return firestoreJsonResponse({
          username: { stringValue: "alice" },
          display_name: { stringValue: "Alice" },
          bio: { stringValue: "Builder" },
          verified: { booleanValue: true },
          created_at: { timestampValue: "2026-12-27T00:00:00.000Z" },
          updated_at: { timestampValue: "2026-12-27T00:00:00.000Z" },
        });
      }
      if (url.includes("/documents/profile_decorations/uid_alice")) {
        return firestoreJsonResponse({
          icon_id: { stringValue: "sparkle" },
          icon_color: { stringValue: "#38bdf8" },
        });
      }
      if (url.includes("/documents/verified_badge_preferences/uid_alice")) {
        return firestoreJsonResponse({
          badge_color: { stringValue: "#10b981" },
        });
      }
      return new Response(null, { status: 404 });
    });

    const result = await fetchPublicProfileBundleRest("alice", mockFetch);
    expect(result).not.toBeNull();
    expect(result!.bundle.profile.username).toBe("alice");
    expect(result!.bundle.customLinks).toHaveLength(1);
    expect(result!.bundle.customLinks[0]?.id).toBe("l1");
    expect(result!.bundle.decoration).toEqual({ iconId: "sparkle", iconColor: "#38BDF8" });
    expect(result!.bundle.verifiedBadgeColor).toBe("#10B981");
    expect(result!.bundle.socialLinkSettings.length).toBeGreaterThanOrEqual(16);
    expect(calls).toHaveLength(7);
    expect(calls.some((url) => url.includes("/documents/public_page_status/uid_alice"))).toBe(true);

    const meta = buildLoadedPublicProfileMeta(
      result!.bundle,
      result!.rawSocialSettings,
      "https://tinki-my.ai.studio",
      1_700_000_000_000,
    );
    expect(meta.bundleStatus).toBe("found");
    expect(meta.fetchedAt).toBe(1_700_000_000_000);
    expect(meta.title).toBe("Alice (@alice) — Tinki");
    expect(meta.ogImageUrl).toContain("/api/og/alice.jpg?v=");
  });

  it("skips child collection fetches when public_page_status is disabled", async () => {
    const calls: string[] = [];
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calls.push(url);

      if (url.includes("/documents/usernames/alice")) {
        return firestoreJsonResponse({ owner_id: { stringValue: "uid_alice" } });
      }
      if (url.includes("/documents/profiles/uid_alice")) {
        return firestoreJsonResponse({
          username: { stringValue: "alice" },
          display_name: { stringValue: "Alice" },
          created_at: { timestampValue: "2026-12-27T00:00:00.000Z" },
          updated_at: { timestampValue: "2026-12-27T00:00:00.000Z" },
        });
      }
      if (url.includes("/documents/public_page_status/uid_alice")) {
        return firestoreJsonResponse({
          user_id: { stringValue: "uid_alice" },
          enabled: { booleanValue: false },
          disabled_until: { nullValue: null },
          updated_at: { timestampValue: "2026-12-30T00:00:00.000Z" },
        });
      }
      return new Response(null, { status: 404 });
    });

    const result = await fetchPublicProfileBundleRest("alice", mockFetch);
    expect(result).not.toBeNull();
    expect(result!.bundle.publicPageStatus?.enabled).toBe(false);
    expect(result!.bundle.customLinks).toEqual([]);
    expect(result!.bundle.decoration).toEqual({ iconId: null, iconColor: null });
    expect(result!.bundle.verifiedBadgeColor).toBeNull();
    expect(calls).toHaveLength(3);
  });

  it("returns null immediately on missing username without fetching child collections", async () => {
    const calls: string[] = [];
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calls.push(url);
      return new Response(null, { status: 404 });
    });

    const result = await fetchPublicProfileBundleRest("missing_user", mockFetch);
    expect(result).toBeNull();
    expect(calls).toHaveLength(1);

    const fallback = buildFallbackPublicProfileMeta(
      "missing_user",
      "https://tinki-my.ai.studio",
      "not_found",
      123,
    );
    expect(fallback.bundleStatus).toBe("not_found");
    expect(fallback.bundle).toBeNull();
    expect(fallback.fetchedAt).toBe(123);
  });
});
