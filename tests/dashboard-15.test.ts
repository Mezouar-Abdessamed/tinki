import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface SnapshotHandlers {
  target: { kind: "collection" | "doc"; name: string; path?: string };
  onNext: (snap: unknown) => void;
  onError: (err: Error) => void;
  unsub: ReturnType<typeof vi.fn>;
}

const { mockAuth, mockGetDoc, mockGetDocs, mockOnSnapshot, handlersList, repoState } = vi.hoisted(
  () => ({
    mockAuth: {
      currentUser: { uid: "admin-1" } as { uid: string } | null,
    },
    mockGetDoc: vi.fn(),
    mockGetDocs: vi.fn(),
    mockOnSnapshot: vi.fn(),
    handlersList: [] as SnapshotHandlers[],
    repoState: {
      failImport: false,
    },
  }),
);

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
  collection: vi.fn((_db, name: string) => ({ kind: "collection", name })),
  deleteDoc: vi.fn(),
  doc: vi.fn((_db, col: string, id: string) => ({ kind: "doc", name: col, path: `${col}/${id}` })),
  getDoc: mockGetDoc,
  getDocs: mockGetDocs,
  getFirestore: vi.fn(() => ({})),
  initializeFirestore: vi.fn(() => ({})),
  limit: vi.fn((n: number) => ({ type: "limit", n })),
  onSnapshot: mockOnSnapshot,
  query: vi.fn((target, ...constraints: unknown[]) => ({
    kind: target.kind,
    name: target.name,
    constraints,
  })),
  serverTimestamp: vi.fn(() => "SERVER_TS"),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn((field: string, op: string, value: unknown) => ({
    type: "where",
    field,
    op,
    value,
  })),
  writeBatch: vi.fn(),
}));

vi.mock("@/lib/firestore-repository", () => {
  if (repoState.failImport) {
    return Promise.reject(new Error("Firestore chunk unavailable"));
  }
  return {
    auth: mockAuth,
    db: {},
    handleFirestoreError: vi.fn((err: unknown) => {
      throw err;
    }),
    OperationType: {
      GET: "get",
      LIST: "list",
      WRITE: "write",
      DELETE: "delete",
    },
  };
});

import {
  ADMIN_FEEDBACKS_QUERY_KEY,
  adminFeedbackReadStateQueryKey,
  getActiveAdminFeedbackHubCountForTests,
  resetAdminFeedbackHubForTests,
  retainAdminFeedbackBadgeListeners,
} from "../src/lib/feedbacks";
import { FEEDBACK_READ_STATES_COLLECTION, FEEDBACK_COLLECTION } from "../src/lib/feedbacks-logic";
import {
  getActiveNotificationHubCountForTests,
  getNotificationsHubSnapshotForTests,
  refreshNotificationsHub,
  resetNotificationsHubForTests,
  retainNotificationsHub,
  updateNotificationsHubState,
} from "../src/lib/notifications";
import {
  countUnreadNotifications,
  normalizeNotificationState,
  resolveVisibleNotifications,
} from "../src/lib/notifications-logic";

async function flushMicrotasks(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 15));
}

function makeMemoryWindow(): Window & typeof globalThis {
  const store = new Map<string, string>();
  return {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size;
      },
    },
  } as unknown as Window & typeof globalThis;
}

describe("1.5 dashboard listener deduplication & lifecycle", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.clearAllMocks();
    handlersList.length = 0;
    repoState.failImport = false;
    mockAuth.currentUser = { uid: "user-1" };
    globalThis.window = makeMemoryWindow();
    resetNotificationsHubForTests();
    resetAdminFeedbackHubForTests();

    mockOnSnapshot.mockImplementation(
      (
        target: { kind: "collection" | "doc"; name: string; path?: string },
        onNext: (snap: unknown) => void,
        onError: (err: Error) => void,
      ) => {
        const unsub = vi.fn();
        handlersList.push({ target, onNext, onError, unsub });
        return unsub;
      },
    );
  });

  afterEach(() => {
    resetNotificationsHubForTests();
    resetAdminFeedbackHubForTests();
    globalThis.window = originalWindow;
  });

  it("shares one set of 3 onSnapshot listeners across multiple NotificationCenter mounts with 0 duplicate getDocs/getDoc", async () => {
    const releaseMobile = retainNotificationsHub("user-1");
    const releaseDesktop = retainNotificationsHub("user-1");
    expect(getNotificationsHubSnapshotForTests("user-1").loading).toBe(true);

    await flushMicrotasks();

    // Only 3 listeners (notifications, feedback_replies, notification_states), NOT 6
    expect(mockOnSnapshot).toHaveBeenCalledTimes(3);
    expect(mockGetDocs).not.toHaveBeenCalled();
    expect(mockGetDoc).not.toHaveBeenCalled();
    expect(getActiveNotificationHubCountForTests()).toBe(1);
    expect(getNotificationsHubSnapshotForTests("user-1").loading).toBe(true);

    // Emit initial snapshots -> transitions cleanly from loading
    handlersList[0]!.onNext({ docs: [] });
    handlersList[1]!.onNext({
      docs: [
        {
          id: "fb-1",
          data: () => ({
            feedback_id: "fb-1",
            recipient_id: "user-1",
            recipient_username: "alice",
            sender_id: "admin",
            sender_username: "abdessamed",
            feedback_excerpt: "Nice!",
            message: "Thanks for reaching out!",
            created_at: "2026-12-27T10:00:00Z",
          }),
        },
      ],
    });
    handlersList[2]!.onNext({ exists: () => false, data: () => undefined });

    const settled = getNotificationsHubSnapshotForTests("user-1");
    expect(settled.loading).toBe(false);
    expect(settled.error).toBe(false);
    expect(settled.allActive.some((item) => item.id === "reply-fb-1")).toBe(true);
    const visibleBeforeSeen = resolveVisibleNotifications(settled.allActive, settled.state);
    expect(countUnreadNotifications(visibleBeforeSeen)).toBeGreaterThan(0);

    // Releasing 1 of 2 consumers keeps the shared listeners alive
    releaseMobile();
    expect(handlersList[0]!.unsub).not.toHaveBeenCalled();
    expect(handlersList[1]!.unsub).not.toHaveBeenCalled();
    expect(handlersList[2]!.unsub).not.toHaveBeenCalled();
    expect(getActiveNotificationHubCountForTests()).toBe(1);

    // Updating state marks notifications seen synchronously across consumers
    updateNotificationsHubState("user-1", {
      ...normalizeNotificationState("user-1"),
      lastSeenAt: Date.now() + 60_000,
    });
    const afterSeen = getNotificationsHubSnapshotForTests("user-1");
    const visibleAfterSeen = resolveVisibleNotifications(afterSeen.allActive, afterSeen.state);
    expect(countUnreadNotifications(visibleAfterSeen)).toBe(0);

    // Releasing final consumer (e.g. logout) unsubscribes every listener immediately
    releaseDesktop();
    expect(handlersList[0]!.unsub).toHaveBeenCalledTimes(1);
    expect(handlersList[1]!.unsub).toHaveBeenCalledTimes(1);
    expect(handlersList[2]!.unsub).toHaveBeenCalledTimes(1);
    expect(getActiveNotificationHubCountForTests()).toBe(0);
  });

  it("unsubscribes old account listeners and opens fresh listeners on account switch", async () => {
    const releaseUser1 = retainNotificationsHub("user-1");
    await flushMicrotasks();
    expect(mockOnSnapshot).toHaveBeenCalledTimes(3);
    const firstBatchUnsubs = handlersList.map((h) => h.unsub);

    // Switch account: user-1 -> user-2
    releaseUser1();
    for (const unsub of firstBatchUnsubs) {
      expect(unsub).toHaveBeenCalledTimes(1);
    }

    mockAuth.currentUser = { uid: "user-2" };
    const releaseUser2 = retainNotificationsHub("user-2");
    await flushMicrotasks();
    expect(mockOnSnapshot).toHaveBeenCalledTimes(6);
    expect(handlersList[5]!.target.path).toBe("notification_states/user-2");

    releaseUser2();
    expect(handlersList[3]!.unsub).toHaveBeenCalledTimes(1);
    expect(handlersList[4]!.unsub).toHaveBeenCalledTimes(1);
    expect(handlersList[5]!.unsub).toHaveBeenCalledTimes(1);
    expect(getActiveNotificationHubCountForTests()).toBe(0);
  });

  it("marks error only when all streams fail and recovers on refreshNotificationsHub retry", async () => {
    const release = retainNotificationsHub("user-1");
    await flushMicrotasks();

    // Fail all 3 streams -> settled with error
    handlersList[0]!.onError(new Error("unavailable"));
    handlersList[1]!.onError(new Error("unavailable"));
    handlersList[2]!.onError(new Error("unavailable"));
    expect(getNotificationsHubSnapshotForTests("user-1").loading).toBe(false);
    expect(getNotificationsHubSnapshotForTests("user-1").error).toBe(true);

    // Retry via refreshNotificationsHub tears down old listeners and attaches fresh ones
    const refreshPromise = refreshNotificationsHub("user-1");
    expect(getNotificationsHubSnapshotForTests("user-1").loading).toBe(true);
    expect(getNotificationsHubSnapshotForTests("user-1").error).toBe(false);
    await flushMicrotasks();

    expect(handlersList[0]!.unsub).toHaveBeenCalledTimes(1);
    expect(mockOnSnapshot).toHaveBeenCalledTimes(6);

    handlersList[3]!.onNext({ docs: [] });
    handlersList[4]!.onNext({ docs: [] });
    handlersList[5]!.onNext({ exists: () => false, data: () => undefined });
    await refreshPromise;
    expect(getNotificationsHubSnapshotForTests("user-1").loading).toBe(false);
    expect(getNotificationsHubSnapshotForTests("user-1").error).toBe(false);

    release();
    expect(handlersList[3]!.unsub).toHaveBeenCalledTimes(1);
  });

  it("hydrates admin feedback badge directly from onSnapshot without duplicate getDocs/getDoc and unsubscribes on logout", async () => {
    const queryClient = new QueryClient();
    mockAuth.currentUser = { uid: "admin-1" };

    const release = retainAdminFeedbackBadgeListeners("admin-1", queryClient);
    await flushMicrotasks();

    expect(mockOnSnapshot).toHaveBeenCalledTimes(2);
    expect(mockGetDocs).not.toHaveBeenCalled();
    expect(mockGetDoc).not.toHaveBeenCalled();
    expect(getActiveAdminFeedbackHubCountForTests()).toBe(1);

    const fbHandler = handlersList.find((h) => h.target.name === FEEDBACK_COLLECTION);
    const readHandler = handlersList.find((h) => h.target.name === FEEDBACK_READ_STATES_COLLECTION);
    expect(fbHandler).toBeDefined();
    expect(readHandler).toBeDefined();

    fbHandler!.onNext({
      docs: [
        {
          id: "fb-1",
          data: () => ({
            user_id: "u1",
            username: "mina",
            category: "feature",
            message: "Awesome tool!",
            created_at: "2026-12-27T12:00:00Z",
          }),
        },
      ],
    });
    // Even when feedback_read_states/{uid} doc does not exist yet, cache must be populated
    readHandler!.onNext({ exists: () => false, data: () => undefined });

    expect(queryClient.getQueryData(ADMIN_FEEDBACKS_QUERY_KEY)).toHaveLength(1);
    expect(queryClient.getQueryData(adminFeedbackReadStateQueryKey("admin-1"))).toEqual({
      userId: "admin-1",
      lastSeenAt: 0,
    });

    // Logout / switch to non-admin unsubscribes immediately
    release();
    expect(fbHandler!.unsub).toHaveBeenCalledTimes(1);
    expect(readHandler!.unsub).toHaveBeenCalledTimes(1);
    expect(getActiveAdminFeedbackHubCountForTests()).toBe(0);
  });
});

describe("1.5 immediate chat launcher & lazy panel split", () => {
  const rootDir = resolve(import.meta.dirname, "..");

  it("renders help-chat-launcher immediately in AccountHelpChat without importing motion/react", () => {
    const launcherSrc = readFileSync(
      resolve(rootDir, "src/components/dashboard/AccountHelpChat.tsx"),
      "utf8",
    );
    expect(launcherSrc).toContain('data-testid="help-chat-launcher"');
    expect(launcherSrc).toContain("HelpChatIconGraphic");
    expect(launcherSrc).toContain('import("@/components/dashboard/AccountHelpChatPanel")');
    expect(launcherSrc).not.toContain("motion/react");
    expect(launcherSrc).not.toContain("help-chat-format");

    const panelSrc = readFileSync(
      resolve(rootDir, "src/components/dashboard/AccountHelpChatPanel.tsx"),
      "utf8",
    );
    expect(panelSrc).not.toContain("motion/react");
    expect(panelSrc).toContain("motion-reduce:animate-none");
    expect(panelSrc).toContain('data-testid="help-chat-panel"');
  });
});
