import { afterEach, describe, expect, it, vi } from "vitest";

const PREVIEW_HOST = "id-preview--4298c200-b131-45d9-9756-df2793a16d49.lovable.app";

describe("Google sign-in domain authorization", () => {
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

  it("does not let an earlier unauthorized warm-up result block a new attempt", async () => {
    vi.resetModules();

    const user = {
      uid: "google-user",
      email: "creator@example.com",
      providerData: [{ providerId: "google.com" }],
      getIdToken: vi.fn(async () => "firebase-id-token"),
    };
    const session = {
      user: {
        id: user.uid,
        email: user.email,
        user_metadata: {},
        identities: [{ provider: "google" }],
      },
    };
    const signInWithPopup = vi.fn(async () => ({ user }));
    const auth = { config: { apiKey: "public-test-key" }, currentUser: user };

    vi.stubGlobal("window", {
      location: { hostname: PREVIEW_HOST, origin: `https://${PREVIEW_HOST}` },
      Headers,
      Response,
      fetch: vi.fn(),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ authorizedDomains: ["tinki.lovable.app"] })),
    );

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
      return { ...actual, signInWithPopup };
    });
    vi.doMock("@/lib/api-client", () => ({
      ApiError: class ApiError extends Error {},
      apiFetch: vi.fn(),
      authApi: { signInWithGoogle: vi.fn(async () => session) },
      notifyAuthListeners: vi.fn(),
    }));
    vi.doMock("@/lib/firestore-repository", () => ({
      checkUsernameAvailableFirestore: vi.fn(),
      createCustomLinkFirestore: vi.fn(),
      createProfileFirestore: vi.fn(),
      fetchProfileByIdFirestore: vi.fn(async () => ({ id: user.uid, username: "creator" })),
      getFirebaseClientAuth: () => auth,
      saveSocialLinkSettingsFirestore: vi.fn(),
      syncFirebaseAccountDoc: vi.fn(async () => {}),
      uploadMediaFirestore: vi.fn(),
    }));
    vi.doMock("@/lib/firebase-user", () => ({ saveFirebaseUser: vi.fn() }));

    const { signInWithGooglePopup, warmUpFirebaseAuth } = await import(
      "../src/lib/firebase-auth"
    );

    await warmUpFirebaseAuth();
    await expect(signInWithGooglePopup()).resolves.toEqual(session);
    expect(signInWithPopup).toHaveBeenCalledOnce();
  });
});
