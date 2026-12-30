import { afterEach, describe, expect, it, vi } from "vitest";

import {
  OAUTH_REDIRECT_PENDING_KEY,
  isIosDevice,
  isIosInAppBrowser,
  isIosStandaloneMode,
  mapFirebaseAuthError,
  shouldFallbackToGoogleRedirect,
} from "../src/lib/firebase-auth-helpers";

const IPHONE_SAFARI_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const IPHONE_INSTAGRAM_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 358.0.0.28.94";
const IPHONE_TIKTOK_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.0.0 JsSdk/2.0 ByteLocale/en";
const IPHONE_WKWEBVIEW_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const ANDROID_CHROME_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

describe("iOS Google sign-in helpers", () => {
  it("detects iPhone, iPad, iPod, and iPadOS desktop user agents", () => {
    expect(isIosDevice(IPHONE_SAFARI_UA)).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5, "MacIntel")).toBe(
      true,
    );
    expect(isIosDevice(ANDROID_CHROME_UA, 5, "Linux armv8l")).toBe(false);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0, "MacIntel")).toBe(
      false,
    );
  });

  it("detects iOS standalone PWA mode only on iOS devices", () => {
    expect(isIosStandaloneMode(IPHONE_SAFARI_UA, true, false)).toBe(true);
    expect(isIosStandaloneMode(IPHONE_SAFARI_UA, false, true)).toBe(true);
    expect(isIosStandaloneMode(IPHONE_SAFARI_UA, false, false)).toBe(false);
    expect(isIosStandaloneMode(ANDROID_CHROME_UA, true, true)).toBe(false);
  });

  it("detects iOS in-app browsers while allowing Safari and Chrome iOS", () => {
    expect(isIosInAppBrowser(IPHONE_INSTAGRAM_UA)).toBe(true);
    expect(isIosInAppBrowser(IPHONE_TIKTOK_UA)).toBe(true);
    expect(isIosInAppBrowser(IPHONE_WKWEBVIEW_UA)).toBe(true);
    expect(isIosInAppBrowser(IPHONE_SAFARI_UA)).toBe(false);
    expect(isIosInAppBrowser(IPHONE_CHROME_UA)).toBe(false);
    expect(isIosInAppBrowser(ANDROID_CHROME_UA)).toBe(false);
  });

  it("falls back to redirect only for network failures on non-iOS top-level windows", () => {
    expect(shouldFallbackToGoogleRedirect("auth/network-request-failed", true, false)).toBe(true);
    expect(shouldFallbackToGoogleRedirect("auth/network-request-failed", true, true)).toBe(false);
    expect(shouldFallbackToGoogleRedirect("auth/network-request-failed", false, false)).toBe(false);
    expect(shouldFallbackToGoogleRedirect("auth/popup-blocked", true, false)).toBe(false);
    expect(shouldFallbackToGoogleRedirect("auth/popup-blocked", true, true)).toBe(false);
    expect(
      shouldFallbackToGoogleRedirect(
        "auth/operation-not-supported-in-this-environment",
        true,
        true,
      ),
    ).toBe(false);
    expect(shouldFallbackToGoogleRedirect("auth/popup-closed-by-user", true, false)).toBe(false);
    expect(shouldFallbackToGoogleRedirect("auth/web-storage-unsupported", true, false)).toBe(false);
    expect(shouldFallbackToGoogleRedirect("auth/unauthorized-domain", true, false)).toBe(false);
  });

  it("maps auth/popup-blocked to Safari wording only on iOS and generic wording elsewhere", () => {
    const iosBlocked = mapFirebaseAuthError({ code: "auth/popup-blocked" }, "Google", {
      isIos: true,
    }).message;
    expect(iosBlocked).toContain("Safari");
    expect(iosBlocked).toContain("email");

    const otherBlocked = mapFirebaseAuthError({ code: "auth/popup-blocked" }, "Google", {
      isIos: false,
    }).message;
    expect(otherBlocked).toBe(
      "Pop-up was blocked. Allow pop-ups and try again, or sign in with email",
    );
    expect(otherBlocked).not.toContain("Safari");

    expect(mapFirebaseAuthError({ code: "auth/web-storage-unsupported" }).message).toContain(
      "Prevent Cross-Site Tracking",
    );
    expect(mapFirebaseAuthError({ code: "auth/internal-error" }).message).toContain("Safari");
  });
});

describe("iOS Google sign-in runtime flows", () => {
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

  async function setupAuthMocks(options: {
    userAgent: string;
    standalone?: boolean;
    signInWithPopup?: ReturnType<typeof vi.fn>;
    signInWithRedirect?: ReturnType<typeof vi.fn>;
    getRedirectResult?: ReturnType<typeof vi.fn>;
    currentUser?: unknown;
    isTopLevel?: boolean;
  }) {
    vi.resetModules();
    const store = new Map<string, string>();
    const win: Record<string, unknown> = {
      location: {
        hostname: "tinki-my.ai.studio",
        origin: "https://tinki-my.ai.studio",
        search: "",
      },
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
      matchMedia: () => ({ matches: false }),
      setTimeout,
      clearTimeout,
      Headers,
      Response,
      fetch: vi.fn(),
    };
    win.self = win;
    win.top = options.isTopLevel === false ? {} : win;
    vi.stubGlobal("window", win);
    vi.stubGlobal("navigator", {
      userAgent: options.userAgent,
      maxTouchPoints: 5,
      platform: "iPhone",
      standalone: options.standalone ?? false,
    });

    const auth = { config: { apiKey: "k" }, currentUser: options.currentUser ?? null };
    const signInWithPopup = options.signInWithPopup ?? vi.fn();
    const signInWithRedirect = options.signInWithRedirect ?? vi.fn(async () => undefined);
    const getRedirectResult = options.getRedirectResult ?? vi.fn(async () => null);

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
      return { ...actual, signInWithPopup, signInWithRedirect, getRedirectResult };
    });
    vi.doMock("@/lib/api-client", () => ({
      ApiError: class ApiError extends Error {},
      apiFetch: vi.fn(),
      authApi: { isLocalStoreAvailable: vi.fn(async () => false) },
      notifyAuthListeners: vi.fn(),
    }));
    vi.doMock("@/lib/firestore-repository", () => ({
      checkUsernameAvailableFirestore: vi.fn(),
      createCustomLinkFirestore: vi.fn(),
      createProfileFirestore: vi.fn(),
      fetchProfileByIdFirestore: vi.fn(async () => null),
      getFirebaseClientAuth: () => auth,
      saveSocialLinkSettingsFirestore: vi.fn(),
      syncFirebaseAccountDoc: vi.fn(async () => {}),
      uploadMediaFirestore: vi.fn(),
    }));
    vi.doMock("@/lib/firebase-user", () => ({ saveFirebaseUser: vi.fn() }));

    const mod = await import("../src/lib/firebase-auth");
    return { mod, store, signInWithPopup, signInWithRedirect, getRedirectResult };
  }

  it("blocks iOS in-app browsers with a clear Safari message", async () => {
    const { mod, signInWithPopup, signInWithRedirect } = await setupAuthMocks({
      userAgent: IPHONE_INSTAGRAM_UA,
    });
    await expect(mod.signInWithGooglePopup()).rejects.toThrow(/Open in Safari/i);
    expect(signInWithPopup).not.toHaveBeenCalled();
    expect(signInWithRedirect).not.toHaveBeenCalled();
  });

  it("keeps the popup flow in iOS standalone mode without automatic redirect", async () => {
    const popupBlocked = Object.assign(new Error("blocked"), { code: "auth/popup-blocked" });
    const { mod, store, signInWithPopup, signInWithRedirect } = await setupAuthMocks({
      userAgent: IPHONE_SAFARI_UA,
      standalone: true,
      signInWithPopup: vi.fn(async () => {
        throw popupBlocked;
      }),
    });
    await expect(mod.signInWithGooglePopup()).rejects.toThrow(/Safari/i);
    expect(signInWithPopup).toHaveBeenCalledOnce();
    expect(signInWithRedirect).not.toHaveBeenCalled();
    expect(store.has(OAUTH_REDIRECT_PENDING_KEY)).toBe(false);
  });

  it("does not redirect when iOS Safari blocks the popup and suggests Safari or email", async () => {
    const popupBlocked = Object.assign(new Error("blocked"), { code: "auth/popup-blocked" });
    const { mod, store, signInWithPopup, signInWithRedirect } = await setupAuthMocks({
      userAgent: IPHONE_SAFARI_UA,
      signInWithPopup: vi.fn(async () => {
        throw popupBlocked;
      }),
    });
    await expect(mod.signInWithGooglePopup()).rejects.toThrow(
      /Allow pop-ups in Safari settings.*email/i,
    );
    expect(signInWithPopup).toHaveBeenCalledOnce();
    expect(signInWithRedirect).not.toHaveBeenCalled();
    expect(store.has(OAUTH_REDIRECT_PENDING_KEY)).toBe(false);
  });

  it("deduplicates concurrent redirect completions and falls back to currentUser", async () => {
    const fbUser = {
      uid: "ios-uid-1",
      email: "iphone@example.com",
      providerData: [{ providerId: "google.com" }],
      getIdToken: vi.fn(async () => "tok"),
    };
    let resolveRedirect!: (v: null) => void;
    const redirectPromise = new Promise<null>((r) => {
      resolveRedirect = r;
    });
    const { mod, store, getRedirectResult } = await setupAuthMocks({
      userAgent: IPHONE_SAFARI_UA,
      currentUser: fbUser,
      getRedirectResult: vi.fn(() => redirectPromise),
    });

    store.set(OAUTH_REDIRECT_PENDING_KEY, "1");
    const first = mod.completeGoogleRedirectIfPending();
    const second = mod.completeGoogleRedirectIfPending();
    resolveRedirect(null);

    const [s1, s2] = await Promise.all([first, second]);
    expect(getRedirectResult).toHaveBeenCalledTimes(1);
    expect(s1?.user.id).toBe("ios-uid-1");
    expect(s2?.user.id).toBe("ios-uid-1");
    expect(store.has(OAUTH_REDIRECT_PENDING_KEY)).toBe(false);
  });
});
