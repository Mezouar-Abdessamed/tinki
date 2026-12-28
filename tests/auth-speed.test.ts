import { afterEach, describe, expect, it, vi } from "vitest";

import {
  OAUTH_REDIRECT_PENDING_KEY,
  buildSessionFromFirebaseUser,
  extractFirebaseProviderNames,
  hasPendingOAuthRedirect,
  mergeSessionWithFirebaseUser,
} from "../src/lib/firebase-auth-helpers";

describe("Fast Firebase session building & non-blocking auth sync", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.doUnmock("@firebase/auth/internal");
    vi.doUnmock("firebase/auth");
    vi.doUnmock("@/lib/api-client");
    vi.doUnmock("@/lib/firestore-repository");
    vi.doUnmock("@/lib/firebase-user");
    vi.resetModules();
  });

  it("extracts providers, builds AuthSession synchronously, and merges providers cleanly", () => {
    expect(
      extractFirebaseProviderNames([
        { providerId: "google.com" },
        { providerId: "password" },
        { providerId: "apple.com" },
        { providerId: "google.com" },
      ]),
    ).toEqual(["google", "email", "apple"]);

    const built = buildSessionFromFirebaseUser({
      uid: "uid-fast-1",
      email: "  Creator@Example.COM ",
      providerData: [{ providerId: "password" }, { providerId: "google.com" }],
    });
    expect(built).toEqual({
      user: {
        id: "uid-fast-1",
        email: "creator@example.com",
        user_metadata: {},
        identities: [{ provider: "email" }, { provider: "google" }],
      },
    });

    const fallbackGoogle = buildSessionFromFirebaseUser({
      uid: "uid-fast-2",
      email: null,
      providerData: [],
    });
    expect(fallbackGoogle.user.identities).toEqual([{ provider: "google" }]);

    const merged = mergeSessionWithFirebaseUser(
      {
        user: {
          id: "old-id",
          email: "creator@example.com",
          user_metadata: {},
          identities: [{ provider: "google" }],
        },
      },
      { uid: "uid-fast-1", providerData: [{ providerId: "password" }] },
    );
    expect(merged.user.id).toBe("uid-fast-1");
    expect(merged.user.identities).toEqual([{ provider: "google" }, { provider: "email" }]);
  });

  it("detects pending OAuth redirects only when initiated or query params are present", () => {
    const emptyStorage = { getItem: () => null };
    const flaggedStorage = {
      getItem: (key: string) => (key === OAUTH_REDIRECT_PENDING_KEY ? "1" : null),
    };

    expect(hasPendingOAuthRedirect(emptyStorage, "")).toBe(false);
    expect(hasPendingOAuthRedirect(emptyStorage, "?foo=bar")).toBe(false);
    expect(hasPendingOAuthRedirect(flaggedStorage, "")).toBe(true);
    expect(hasPendingOAuthRedirect(emptyStorage, "?state=abc&code=123")).toBe(true);
  });

  it("resolves syncSessionFromFirebaseUser immediately without waiting on Firestore or /api/auth/google", async () => {
    vi.resetModules();

    let resolveSlowProfile!: (value: null) => void;
    const slowProfilePromise = new Promise<null>((resolve) => {
      resolveSlowProfile = resolve;
    });

    const signInWithGoogleSpy = vi.fn();
    const notifyAuthListenersSpy = vi.fn();
    const getRedirectResultSpy = vi.fn(async () => null);
    const syncAccountSpy = vi.fn(async () => {});

    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      location: { hostname: "localhost", origin: "http://localhost:3000", search: "" },
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
      Headers,
      Response,
      fetch: vi.fn(),
    });

    vi.doMock("@firebase/auth/internal", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@firebase/auth/internal")>();
      return {
        ...actual,
        FetchProvider: { initialize: vi.fn() },
        _castAuth: (value: unknown) => value,
      };
    });
    vi.doMock("firebase/auth", async (importOriginal) => {
      const actual = await importOriginal<typeof import("firebase/auth")>();
      return { ...actual, getRedirectResult: getRedirectResultSpy };
    });
    vi.doMock("@/lib/api-client", () => ({
      ApiError: class ApiError extends Error {},
      apiFetch: vi.fn(),
      authApi: {
        isLocalStoreAvailable: vi.fn(async () => false),
        signInWithGoogle: signInWithGoogleSpy,
      },
      notifyAuthListeners: notifyAuthListenersSpy,
    }));
    vi.doMock("@/lib/firestore-repository", () => ({
      checkUsernameAvailableFirestore: vi.fn(),
      createCustomLinkFirestore: vi.fn(),
      createProfileFirestore: vi.fn(),
      fetchProfileByIdFirestore: vi.fn(() => slowProfilePromise),
      getFirebaseClientAuth: () => ({ config: { apiKey: "k" }, currentUser: null }),
      saveSocialLinkSettingsFirestore: vi.fn(),
      syncFirebaseAccountDoc: syncAccountSpy,
      uploadMediaFirestore: vi.fn(),
    }));
    vi.doMock("@/lib/firebase-user", () => ({ saveFirebaseUser: vi.fn() }));

    const { completeGoogleRedirectIfPending, syncSessionFromFirebaseUser } =
      await import("../src/lib/firebase-auth");

    // Normal page load: skips getRedirectResult completely
    expect(await completeGoogleRedirectIfPending()).toBeNull();
    expect(getRedirectResultSpy).not.toHaveBeenCalled();

    // When redirect flag is present, consumes flag and calls getRedirectResult
    store.set(OAUTH_REDIRECT_PENDING_KEY, "1");
    expect(await completeGoogleRedirectIfPending()).toBeNull();
    expect(getRedirectResultSpy).toHaveBeenCalledTimes(1);
    expect(store.has(OAUTH_REDIRECT_PENDING_KEY)).toBe(false);

    // syncSessionFromFirebaseUser returns immediately even while Firestore profile lookup is still pending
    const fbUser = {
      uid: "uid-instant",
      email: "Instant@Example.com",
      providerData: [{ providerId: "google.com" }],
      getIdToken: vi.fn(async () => "tok"),
    } as never;

    const session = await syncSessionFromFirebaseUser(fbUser);
    expect(session).toEqual({
      user: {
        id: "uid-instant",
        email: "instant@example.com",
        user_metadata: {},
        identities: [{ provider: "google" }],
      },
    });
    expect(notifyAuthListenersSpy).toHaveBeenCalledWith(session);
    expect(signInWithGoogleSpy).not.toHaveBeenCalled();

    // Cleanly settle background promise
    resolveSlowProfile(null);
    await new Promise((r) => setTimeout(r, 10));
    expect(syncAccountSpy).toHaveBeenCalled();
  });
});
