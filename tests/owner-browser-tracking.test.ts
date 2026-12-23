import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  OWNER_PREFIX,
  isOwnerBrowser,
  markOwnerBrowser,
  trackCustomLinkClick,
  trackProfileView,
  trackSocialClick,
} from "../src/lib/analytics";

function createMemoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    storage: {
      get length() {
        return data.size;
      },
      clear: () => data.clear(),
      getItem: (key: string) => data.get(key) ?? null,
      key: (index: number) => Array.from(data.keys())[index] ?? null,
      removeItem: (key: string) => {
        data.delete(key);
      },
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
    } satisfies Storage,
  };
}

describe("owner browser analytics exclusion", () => {
  let storageData: Map<string, string>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const mem = createMemoryStorage();
    storageData = mem.data;
    vi.stubGlobal("window", { localStorage: mem.storage });
    fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 201,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does not count the owner's profile after marking and logging out", async () => {
    const ownerProfileId = "owner-profile-1";

    expect(isOwnerBrowser(ownerProfileId)).toBe(false);
    markOwnerBrowser(ownerProfileId);
    expect(storageData.get(`${OWNER_PREFIX}${ownerProfileId}`)).toBe("1");
    expect(isOwnerBrowser(ownerProfileId)).toBe(true);

    // Simulate logged-out visit (isOwner = false)
    await trackProfileView(ownerProfileId, false);
    trackSocialClick(ownerProfileId, "github", false);
    trackCustomLinkClick(ownerProfileId, "link-1", false);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still counts another profile in the same browser", async () => {
    const ownerProfileId = "owner-profile-1";
    const otherProfileId = "other-profile-2";

    markOwnerBrowser(ownerProfileId);
    expect(isOwnerBrowser(ownerProfileId)).toBe(true);
    expect(isOwnerBrowser(otherProfileId)).toBe(false);

    await trackProfileView(otherProfileId, false);
    trackSocialClick(otherProfileId, "x", false);
    trackCustomLinkClick(otherProfileId, "link-2", false);

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps the existing isOwner check when the browser is not marked", async () => {
    const profileId = "unmarked-owner-profile";

    expect(isOwnerBrowser(profileId)).toBe(false);

    await trackProfileView(profileId, true);
    trackSocialClick(profileId, "instagram", true);
    trackCustomLinkClick(profileId, "link-3", true);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not throw when localStorage is unavailable", async () => {
    const profileId = "profile-no-storage";
    const throwingWindow = {};
    Object.defineProperty(throwingWindow, "localStorage", {
      get() {
        throw new Error("SecurityError: storage unavailable");
      },
    });
    vi.stubGlobal("window", throwingWindow);

    expect(() => markOwnerBrowser(profileId)).not.toThrow();
    expect(() => isOwnerBrowser(profileId)).not.toThrow();
    expect(isOwnerBrowser(profileId)).toBe(false);

    await expect(trackProfileView(profileId, false)).resolves.toBeUndefined();
    expect(() => trackSocialClick(profileId, "github", false)).not.toThrow();
    expect(() => trackCustomLinkClick(profileId, "link-4", false)).not.toThrow();
  });
});
