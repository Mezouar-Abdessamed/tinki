import { describe, expect, it } from "vitest";

import {
  buildEmailVerificationContinueUrl,
  mapFirebaseAuthError,
  toFirebaseProxyUrl,
} from "../src/lib/firebase-auth-helpers";
import {
  handleFirebaseProxyRequest,
  resolveFirebaseProxyTarget,
} from "../src/server/firebase-proxy.server";

describe("Firebase Auth proxy & client error helpers", () => {
  it("maps only HTTPS Firebase Auth origins to same-origin proxy paths", () => {
    expect(
      toFirebaseProxyUrl("https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=k1"),
    ).toBe("/api/firebase-proxy/identitytoolkit/v1/accounts:signInWithIdp?key=k1");
    expect(toFirebaseProxyUrl("https://securetoken.googleapis.com/v1/token?key=k1")).toBe(
      "/api/firebase-proxy/securetoken/v1/token?key=k1",
    );
    expect(
      toFirebaseProxyUrl("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=k1"),
    ).toBeNull();
    expect(
      toFirebaseProxyUrl("https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=k1"),
    ).toBeNull();
    expect(
      toFirebaseProxyUrl("http://identitytoolkit.googleapis.com/v1/projects?key=k1"),
    ).toBeNull();
    expect(toFirebaseProxyUrl("https://evil.example/v1/projects?key=k1")).toBeNull();
    expect(toFirebaseProxyUrl("not a url")).toBeNull();
  });

  it("validates proxy targets strictly against service, path allowlist, and API key", () => {
    const ok = resolveFirebaseProxyTarget(
      "/api/firebase-proxy/identitytoolkit/v1/projects",
      "?key=expected-key",
      "expected-key",
    );
    expect(ok.service).toBe("identitytoolkit");
    expect(ok.upstreamUrl).toBe(
      "https://identitytoolkit.googleapis.com/v1/projects?key=expected-key",
    );

    const okToken = resolveFirebaseProxyTarget(
      "/api/firebase-proxy/securetoken/v1/token",
      "?key=expected-key",
      "expected-key",
    );
    expect(okToken.upstreamUrl).toBe(
      "https://securetoken.googleapis.com/v1/token?key=expected-key",
    );

    expect(() =>
      resolveFirebaseProxyTarget(
        "/api/firebase-proxy/identitytoolkit/v1/projects",
        "?key=wrong-key",
        "expected-key",
      ),
    ).toThrow(/Invalid Firebase API key/);

    expect(() =>
      resolveFirebaseProxyTarget(
        "/api/firebase-proxy/identitytoolkit/v1/../v2/admin",
        "?key=expected-key",
        "expected-key",
      ),
    ).toThrow(/Unsupported Firebase Auth endpoint/);

    expect(() =>
      resolveFirebaseProxyTarget(
        "/api/firebase-proxy/storage/v1/projects",
        "?key=expected-key",
        "expected-key",
      ),
    ).toThrow(/Not found/);

    // Strictly allowlisted client endpoints succeed
    for (const allowedPath of [
      "/api/firebase-proxy/identitytoolkit/v1/accounts:signInWithPassword",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:signInWithIdp",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:createAuthUri",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:lookup",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:update",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:resetPassword",
    ]) {
      const target = resolveFirebaseProxyTarget(allowedPath, "?key=expected-key", "expected-key");
      expect(target.service).toBe("identitytoolkit");
    }

    // Disallowed/unused endpoints (including signUp & sendOobCode) and URL-encoded tricks fail with 403
    for (const disallowedPath of [
      "/api/firebase-proxy/identitytoolkit/v1/accounts:signUp",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:sendOobCode",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:delete",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:signInWithCustomToken",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:signInWithPhoneNumber",
      "/api/firebase-proxy/identitytoolkit/v1/accounts:sendVerificationCode",
      "/api/firebase-proxy/securetoken/v1/projects",
      "/api/firebase-proxy/identitytoolkit/v1/accounts%3AsignInWithPassword",
    ]) {
      expect(() =>
        resolveFirebaseProxyTarget(disallowedPath, "?key=expected-key", "expected-key"),
      ).toThrow(/Unsupported Firebase Auth endpoint/);
    }
  });

  it("forwards allowlisted headers/body and handles upstream errors cleanly", async () => {
    let seenUrl = "";
    let seenHeaders: Headers | undefined;
    let seenBody = "";

    const req = new Request(
      "http://localhost:3000/api/firebase-proxy/identitytoolkit/v1/accounts:signInWithIdp?key=expected-key",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-firebase-locale": "en",
          cookie: "tinki_session=secret",
          authorization: "Bearer secret",
        },
        body: JSON.stringify({ requestUri: "https://example.com" }),
      },
    );

    const res = await handleFirebaseProxyRequest(req, {
      expectedApiKey: "expected-key",
      fetchImpl: async (input, init) => {
        seenUrl = String(input);
        seenHeaders = new Headers(init?.headers);
        seenBody = init?.body ? Buffer.from(init.body as ArrayBuffer).toString("utf8") : "";
        return new Response(JSON.stringify({ idToken: "mock-id-token" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });

    expect(res.status).toBe(200);
    expect(seenUrl).toBe(
      "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=expected-key",
    );
    expect(seenHeaders?.get("x-firebase-locale")).toBe("en");
    expect(seenHeaders?.get("cookie")).toBeNull();
    expect(seenHeaders?.get("authorization")).toBeNull();
    expect(seenBody).toBe('{"requestUri":"https://example.com"}');
    expect(await res.json()).toEqual({ idToken: "mock-id-token" });

    const badMethod = await handleFirebaseProxyRequest(
      new Request(
        "http://localhost:3000/api/firebase-proxy/identitytoolkit/v1/projects?key=expected-key",
        { method: "DELETE" },
      ),
      { expectedApiKey: "expected-key" },
    );
    expect(badMethod.status).toBe(405);

    const failedUpstream = await handleFirebaseProxyRequest(
      new Request(
        "http://localhost:3000/api/firebase-proxy/identitytoolkit/v1/projects?key=expected-key",
      ),
      {
        expectedApiKey: "expected-key",
        fetchImpl: async () => {
          throw new TypeError("fetch failed");
        },
      },
    );
    expect(failedUpstream.status).toBe(502);
  });

  it("maps Firebase network, cancellation, and configuration errors cleanly", () => {
    const netErr = mapFirebaseAuthError({
      code: "auth/network-request-failed",
      message: "Firebase: Error (auth/network-request-failed).",
    });
    expect(netErr.isNetworkError).toBe(true);
    expect(netErr.isCancelled).toBe(false);
    expect(netErr.message.includes("Firebase:")).toBe(false);

    const cancelled = mapFirebaseAuthError({ code: "auth/popup-closed-by-user" });
    expect(cancelled.isCancelled).toBe(true);

    const genericFirebase = mapFirebaseAuthError(new Error("Firebase: Error (auth/unknown)."));
    expect(genericFirebase.message).toBe("Authentication didn't work. Please try again");

    const expiredCode = mapFirebaseAuthError({ code: "auth/expired-action-code" });
    expect(expiredCode.message.toLowerCase()).toContain("expired");

    const appleCancelled = mapFirebaseAuthError({ code: "auth/popup-closed-by-user" }, "Apple");
    expect(appleCancelled.isCancelled).toBe(true);
    expect(appleCancelled.message).toBe("Apple sign-in was cancelled");

    const appleNotAllowed = mapFirebaseAuthError({ code: "auth/operation-not-allowed" }, "Apple");
    expect(appleNotAllowed.message).toContain("Apple sign-in is not enabled yet");

    expect(
      buildEmailVerificationContinueUrl(
        "https://ais-dev.example.run.app",
        "user@example.com",
        "myhandle",
      ),
    ).toBe(
      "https://ais-dev.example.run.app/verify-email?email=dzwolf240%40gmail.com&username=myhandle",
    );
  });

  it("scopes Firestore proxy strictly to configured project/database, allowed collections, and Bearer-authenticated commits", async () => {
    const projectId = "proj-1";
    const databaseId = "db-1";
    const root = `/api/firebase-proxy/firestore/v1/projects/${projectId}/databases/${databaseId}/documents`;

    const docTarget = resolveFirebaseProxyTarget(
      `${root}/profiles/user_123`,
      "?key=expected-key",
      "expected-key",
      { projectId, databaseId },
    );
    expect(docTarget).toEqual({
      service: "firestore",
      firestoreOp: "doc_get",
      upstreamUrl: `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/profiles/user_123?key=expected-key`,
    });

    const commitTarget = resolveFirebaseProxyTarget(
      `${root}:commit`,
      "?key=expected-key",
      "expected-key",
      { projectId, databaseId },
    );
    expect(commitTarget.firestoreOp).toBe("commit_post");

    for (const [badPath, badSearch] of [
      [
        `/api/firebase-proxy/firestore/v1/projects/other/databases/${databaseId}/documents/profiles/u1`,
        "?key=expected-key",
      ],
      [
        `/api/firebase-proxy/firestore/v1/projects/${projectId}/databases/(default)/documents/profiles/u1`,
        "?key=expected-key",
      ],
      [`${root}/profiles`, "?key=expected-key"],
      [`${root}/profile_events/ev1`, "?key=expected-key"],
      [`${root}/profiles/u1/sub/doc`, "?key=expected-key"],
      [`${root}/profiles/u1`, "?key=expected-key&mask.fieldPaths=bio"],
    ] as const) {
      expect(() =>
        resolveFirebaseProxyTarget(badPath, badSearch, "expected-key", { projectId, databaseId }),
      ).toThrow();
    }

    // Unauthenticated commit is rejected with 401
    const unauthCommit = await handleFirebaseProxyRequest(
      new Request(`http://localhost:3000${root}:commit?key=expected-key`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ writes: [] }),
      }),
      { expectedApiKey: "expected-key", projectId, databaseId },
    );
    expect(unauthCommit.status).toBe(401);

    // Wrong method on doc_get is rejected with 405
    const badDocMethod = await handleFirebaseProxyRequest(
      new Request(`http://localhost:3000${root}/profiles/u1?key=expected-key`, {
        method: "POST",
        body: "{}",
      }),
      { expectedApiKey: "expected-key", projectId, databaseId },
    );
    expect(badDocMethod.status).toBe(405);

    // Authenticated commit forwards Bearer token but never cookies
    let seenHeaders: Headers | undefined;
    const okCommit = await handleFirebaseProxyRequest(
      new Request(`http://localhost:3000${root}:commit?key=expected-key`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer fb-id-token",
          cookie: "tinki_session=secret",
        },
        body: JSON.stringify({ writes: [] }),
      }),
      {
        expectedApiKey: "expected-key",
        projectId,
        databaseId,
        fetchImpl: async (_input, init) => {
          seenHeaders = new Headers(init?.headers);
          return new Response("{}", { status: 200 });
        },
      },
    );
    expect(okCommit.status).toBe(200);
    expect(seenHeaders?.get("authorization")).toBe("Bearer fb-id-token");
    expect(seenHeaders?.get("cookie")).toBeNull();
  });
});
