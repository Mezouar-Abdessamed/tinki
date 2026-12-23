import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VIEW_PREFIX, trackCustomLinkClick, trackSocialClick } from "../src/lib/analytics";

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

async function flushMicrotasks() {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve();
  }
}

describe("click tracking retry on failure", () => {
  const profileId = "profile-123";
  let storageData: Map<string, string>;

  beforeEach(() => {
    const mem = createMemoryStorage();
    storageData = mem.data;
    vi.stubGlobal("window", { localStorage: mem.storage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps the seen key and suppresses double taps when social click succeeds with keepalive", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 201,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const seenKey = `${VIEW_PREFIX}${profileId}:social:github`;
    trackSocialClick(profileId, "github", false);
    // Double tap while the request is in flight must be ignored
    trackSocialClick(profileId, "github", false);

    expect(storageData.has(seenKey)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      keepalive: true,
    });

    await flushMicrotasks();
    expect(storageData.has(seenKey)).toBe(true);

    // Subsequent tap after success is still suppressed
    trackSocialClick(profileId, "github", false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("clears the seen key on non-ok response for social click so the next tap retries", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Server error", { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const seenKey = `${VIEW_PREFIX}${profileId}:social:x`;
    trackSocialClick(profileId, "x", false);
    // In-flight double tap is still blocked because markSeen runs before sending
    trackSocialClick(profileId, "x", false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(storageData.has(seenKey)).toBe(true);

    await flushMicrotasks();
    expect(storageData.has(seenKey)).toBe(false);

    // Next tap after failure retries and keeps the key on success
    trackSocialClick(profileId, "x", false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: "POST",
      keepalive: true,
    });

    await flushMicrotasks();
    expect(storageData.has(seenKey)).toBe(true);
  });

  it("clears the seen key on network failure for custom link click so the next tap retries", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const linkId = "link-456";
    const seenKey = `${VIEW_PREFIX}${profileId}:link:${linkId}`;

    trackCustomLinkClick(profileId, linkId, false);
    // In-flight double tap is still blocked
    trackCustomLinkClick(profileId, linkId, false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(storageData.has(seenKey)).toBe(true);

    await flushMicrotasks();
    expect(storageData.has(seenKey)).toBe(false);

    // Retry succeeds and persists the seen key
    trackCustomLinkClick(profileId, linkId, false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: "POST",
      keepalive: true,
    });

    await flushMicrotasks();
    expect(storageData.has(seenKey)).toBe(true);
  });
});
