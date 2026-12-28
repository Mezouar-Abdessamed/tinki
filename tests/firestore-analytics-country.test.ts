import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockEvents, mockGetDocs } = vi.hoisted(() => {
  const events: Array<Record<string, unknown>> = [];
  return {
    mockEvents: events,
    mockGetDocs: vi.fn(async () => ({
      docs: events.map((ev, idx) => ({
        id: `ev-${idx}`,
        data: () => ev,
      })),
    })),
    mockAuth: {
      currentUser: {
        uid: "owner-uid-1",
      },
    },
  };
});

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

vi.mock("firebase/firestore", () => ({
  Timestamp: class {},
  collection: vi.fn((_db, name: string) => ({ name })),
  deleteDoc: vi.fn(),
  doc: vi.fn((_db, ...segments: string[]) => ({ path: segments.join("/") })),
  getDoc: vi.fn(),
  getDocFromServer: vi.fn(),
  getDocs: mockGetDocs,
  getFirestore: vi.fn(() => ({})),
  initializeFirestore: vi.fn(() => ({})),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn((ref) => ref),
  serverTimestamp: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(),
}));

import { fetchAnalyticsFirestore } from "../src/lib/firestore-repository";

describe("fetchAnalyticsFirestore country aggregation", () => {
  beforeEach(() => {
    mockEvents.length = 0;
    vi.clearAllMocks();
  });

  it("counts a visitor's country once even when an earlier profile_view doc had country: null", async () => {
    mockEvents.push(
      {
        id: "ev-1",
        profile_id: "owner-uid-1",
        event_type: "profile_view",
        visitor_id: "v-1",
        country: null,
      },
      {
        id: "ev-2",
        profile_id: "owner-uid-1",
        event_type: "profile_view",
        visitor_id: "v-1",
        country: "DZ",
      },
      {
        id: "ev-3",
        profile_id: "owner-uid-1",
        event_type: "profile_view",
        visitor_id: "v-1",
        country: "FR",
      },
      {
        id: "ev-4",
        profile_id: "owner-uid-1",
        event_type: "profile_view",
        visitor_id: null,
        country: "US",
      },
    );

    const result = await fetchAnalyticsFirestore("owner-uid-1");
    expect(result.views).toBe(2);
    expect(result.byCountry).toEqual({ DZ: 1, US: 1 });
  });
});
