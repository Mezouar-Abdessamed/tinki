import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetDocs, mockLimit, mockOrderBy, mockWhere, mockQuery } = vi.hoisted(() => ({
  mockAuth: {
    currentUser: {
      uid: "owner-uid-1",
    },
  },
  mockGetDocs: vi.fn(),
  mockLimit: vi.fn((n: number) => ({ type: "limit", n })),
  mockOrderBy: vi.fn((field: string, dir?: string) => ({ type: "orderBy", field, dir })),
  mockWhere: vi.fn((field: string, op: string, value: unknown) => ({
    type: "where",
    field,
    op,
    value,
  })),
  mockQuery: vi.fn((ref, ...constraints: unknown[]) => ({ ref, constraints })),
}));

vi.mock("firebase/app", () => ({
  getApp: vi.fn(() => ({})),
  getApps: vi.fn(() => [{}]),
  initializeApp: vi.fn(() => ({})),
}));

vi.mock("firebase/auth", () => ({
  browserLocalPersistence: {},
  getAuth: vi.fn(() => mockAuth),
  setPersistence: vi.fn(async () => undefined),
}));

vi.mock("firebase/firestore", () => {
  class MockTimestamp {
    readonly millis: number;
    constructor(millis: number) {
      this.millis = millis;
    }
    static fromMillis(millis: number) {
      return new MockTimestamp(millis);
    }
    toDate() {
      return new Date(this.millis);
    }
  }
  return {
    Timestamp: MockTimestamp,
    collection: vi.fn((_db, name: string) => ({ name })),
    deleteDoc: vi.fn(),
    doc: vi.fn((_db, ...segments: string[]) => ({ path: segments.join("/") })),
    getDoc: vi.fn(),
    getDocFromServer: vi.fn(),
    getDocs: mockGetDocs,
    getFirestore: vi.fn(() => ({})),
    initializeFirestore: vi.fn(() => ({})),
    limit: mockLimit,
    orderBy: mockOrderBy,
    query: mockQuery,
    serverTimestamp: vi.fn(),
    setDoc: vi.fn(),
    updateDoc: vi.fn(),
    where: mockWhere,
    writeBatch: vi.fn(),
  };
});

import {
  ANALYTICS_CACHE_MAX_AGE_MS,
  ANALYTICS_DELTA_MAX_FETCH,
  ANALYTICS_DELTA_OVERLAP_MS,
  ANALYTICS_FRESH_TTL_MS,
  ANALYTICS_MAX_EVENTS_FETCH,
  clearAnalyticsCache,
  getLatestEventTimestampMs,
  mergeAnalyticsEvents,
  readAnalyticsCache,
  writeAnalyticsCache,
  type CachedAnalyticsEventRecord,
} from "../src/lib/analytics-cache";
import {
  fetchAnalyticsEventsFirestore,
  resetAnalyticsQueryCapabilitiesForTests,
} from "../src/lib/firestore-repository";

function createMemoryStorage(quotaThrowOnLarge = false): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      if (quotaThrowOnLarge && value.length > 120_000) {
        throw new Error("QuotaExceededError");
      }
      map.set(key, value);
    },
  };
}

describe("analytics-cache helpers", () => {
  it("computes latest timestamp and merges/deduplicates events descending with cap", () => {
    const existing: CachedAnalyticsEventRecord[] = [
      {
        id: "ev-1",
        event_type: "profile_view",
        visitor_id: "v1",
        country: "US",
        platform: null,
        custom_link_id: null,
        created_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "ev-2",
        event_type: "social_click",
        visitor_id: "v1",
        country: null,
        platform: "github",
        custom_link_id: null,
        created_at: "2026-12-20T09:00:00.000Z",
      },
    ];
    const incoming: CachedAnalyticsEventRecord[] = [
      {
        id: "ev-1",
        event_type: "profile_view",
        visitor_id: "v1",
        country: "GB",
        platform: null,
        custom_link_id: null,
        created_at: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "ev-3",
        event_type: "custom_link_click",
        visitor_id: "v2",
        country: null,
        platform: null,
        custom_link_id: "link-1",
        created_at: "2026-12-21T10:00:00.000Z",
      },
    ];

    const merged = mergeAnalyticsEvents(existing, incoming, 2);
    expect(merged.map((e) => e.id)).toEqual(["ev-3", "ev-1"]);
    expect(merged[1]?.country).toBe("GB");
    expect(getLatestEventTimestampMs(merged)).toBe(Date.parse("2026-12-21T10:00:00.000Z"));
  });

  it("reads/writes cache safely, expires stale snapshots, shrinks on quota error, and clears cleanly", () => {
    const storage = createMemoryStorage();
    const nowMs = 1_800_000_000_000;

    writeAnalyticsCache(
      "user-1",
      {
        version: 1,
        fetchedAtMs: nowMs,
        latestEventMs: nowMs - 1000,
        truncated: false,
        events: [
          {
            id: "ev-1",
            event_type: "profile_view",
            visitor_id: "v1",
            country: "US",
            platform: null,
            custom_link_id: null,
            created_at: new Date(nowMs - 1000).toISOString(),
          },
        ],
      },
      storage,
    );

    const hit = readAnalyticsCache("user-1", storage, nowMs + 10_000);
    expect(hit?.events).toHaveLength(1);
    expect(
      readAnalyticsCache("user-1", storage, nowMs + ANALYTICS_CACHE_MAX_AGE_MS + 1),
    ).toBeNull();

    // Corrupt JSON does not crash
    storage.setItem("tinki_analytics_cache_v1:bad", "{not-json");
    expect(readAnalyticsCache("bad", storage, nowMs)).toBeNull();

    // Quota fallback shrinks to 500 events cleanly
    const tightStorage = createMemoryStorage(true);
    const manyEvents: CachedAnalyticsEventRecord[] = Array.from({ length: 1200 }, (_, idx) => ({
      id: `ev-${idx}`,
      event_type: "profile_view",
      visitor_id: `visitor-${idx}`,
      country: "US",
      platform: null,
      custom_link_id: null,
      created_at: new Date(nowMs - idx * 1000).toISOString(),
    }));
    writeAnalyticsCache(
      "user-quota",
      {
        version: 1,
        fetchedAtMs: nowMs,
        latestEventMs: nowMs,
        truncated: false,
        events: manyEvents,
      },
      tightStorage,
    );
    const shrunk = readAnalyticsCache("user-quota", tightStorage, nowMs + 1000);
    expect(shrunk?.events).toHaveLength(500);
    expect(shrunk?.truncated).toBe(true);

    // clearAnalyticsCache removes single user or all analytics keys
    storage.setItem("unrelated_key", "keep");
    clearAnalyticsCache("user-1", storage);
    expect(readAnalyticsCache("user-1", storage, nowMs)).toBeNull();
    clearAnalyticsCache(undefined, storage);
    expect(storage.getItem("unrelated_key")).toBe("keep");
    expect(storage.getItem("tinki_analytics_cache_v1:bad")).toBeNull();
  });
});

describe("fetchAnalyticsEventsFirestore bounded query & delta sync", () => {
  let storage: Storage;

  beforeEach(() => {
    vi.clearAllMocks();
    resetAnalyticsQueryCapabilitiesForTests();
    storage = createMemoryStorage();
  });

  it("bounds cold reads with limit(), serves fresh reads from cache, and runs incremental delta sync", async () => {
    const t0 = Date.parse("2026-12-20T12:00:00.000Z");
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "ev-2",
          data: () => ({
            event_type: "social_click",
            visitor_id: "v-1",
            platform: "github",
            created_at: "2026-12-20T11:30:00.000Z",
          }),
        },
        {
          id: "ev-1",
          data: () => ({
            event_type: "profile_view",
            visitor_id: "v-1",
            country: "US",
            created_at: "2026-12-20T11:00:00.000Z",
          }),
        },
      ],
    });

    // 1. Cold read applies limit(ANALYTICS_MAX_EVENTS_FETCH) & orderBy(created_at, desc)
    const first = await fetchAnalyticsEventsFirestore("owner-uid-1", {
      storage,
      nowMs: t0,
    });
    expect(first).toHaveLength(2);
    expect(mockGetDocs).toHaveBeenCalledTimes(1);
    expect(mockOrderBy).toHaveBeenCalledWith("created_at", "desc");
    expect(mockLimit).toHaveBeenCalledWith(ANALYTICS_MAX_EVENTS_FETCH);

    // 2. Warm read within fresh TTL makes 0 Firestore reads
    const warm = await fetchAnalyticsEventsFirestore("owner-uid-1", {
      storage,
      nowMs: t0 + ANALYTICS_FRESH_TTL_MS - 1_000,
    });
    expect(warm).toHaveLength(2);
    expect(mockGetDocs).toHaveBeenCalledTimes(1);

    // 3. Stale read triggers bounded incremental delta query since (latest - 5m overlap)
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "ev-3",
          data: () => ({
            event_type: "custom_link_click",
            visitor_id: "v-2",
            custom_link_id: "link-1",
            created_at: "2026-12-20T12:04:00.000Z",
          }),
        },
      ],
    });

    const t1 = t0 + ANALYTICS_FRESH_TTL_MS + 60_000;
    const afterDelta = await fetchAnalyticsEventsFirestore("owner-uid-1", {
      storage,
      nowMs: t1,
    });
    expect(mockGetDocs).toHaveBeenCalledTimes(2);
    expect(mockWhere).toHaveBeenCalledWith(
      "created_at",
      ">=",
      expect.objectContaining({
        millis: Date.parse("2026-12-20T11:30:00.000Z") - ANALYTICS_DELTA_OVERLAP_MS,
      }),
    );
    expect(mockLimit).toHaveBeenLastCalledWith(ANALYTICS_DELTA_MAX_FETCH);
    expect(afterDelta).toHaveLength(3);
    expect(afterDelta[0]?.custom_link_id).toBe("link-1");
  });

  it("remembers missing composite index per session and still bounds fallback query with limit()", async () => {
    const t0 = Date.parse("2026-12-20T12:00:00.000Z");
    const indexErr = Object.assign(new Error("The query requires an index."), {
      code: "failed-precondition",
    });

    mockGetDocs.mockRejectedValueOnce(indexErr).mockResolvedValueOnce({
      docs: [
        {
          id: "ev-1",
          data: () => ({
            event_type: "profile_view",
            visitor_id: "v-1",
            country: "DZ",
            created_at: "2026-12-20T10:00:00.000Z",
          }),
        },
      ],
    });

    const first = await fetchAnalyticsEventsFirestore("owner-uid-1", {
      storage,
      nowMs: t0,
    });
    expect(first).toHaveLength(1);
    expect(mockGetDocs).toHaveBeenCalledTimes(2);
    expect(mockLimit).toHaveBeenLastCalledWith(ANALYTICS_MAX_EVENTS_FETCH);

    // Subsequent stale read goes straight to bounded fallback query in 1 RTT (no wasted failing RPC)
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          id: "ev-1",
          data: () => ({
            event_type: "profile_view",
            visitor_id: "v-1",
            country: "DZ",
            created_at: "2026-12-20T10:00:00.000Z",
          }),
        },
        {
          id: "ev-2",
          data: () => ({
            event_type: "social_click",
            visitor_id: "v-2",
            platform: "x",
            created_at: "2026-12-20T12:02:00.000Z",
          }),
        },
      ],
    });

    const second = await fetchAnalyticsEventsFirestore("owner-uid-1", {
      storage,
      nowMs: t0 + ANALYTICS_FRESH_TTL_MS + 5_000,
    });
    expect(second).toHaveLength(2);
    expect(mockGetDocs).toHaveBeenCalledTimes(3);
  });

  it("does not swallow non-index permission errors into a duplicate query", async () => {
    const permErr = Object.assign(new Error("Missing or insufficient permissions."), {
      code: "permission-denied",
    });
    mockGetDocs.mockRejectedValueOnce(permErr);

    await expect(
      fetchAnalyticsEventsFirestore("owner-uid-1", { storage, bypassCache: true }),
    ).rejects.toThrow();
    expect(mockGetDocs).toHaveBeenCalledTimes(1);
  });
});
