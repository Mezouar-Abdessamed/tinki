import fs from "node:fs";
import path from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import firebaseConfig from "../firebase-applet-config.json";
import {
  decodeFirestoreRestFields,
  deleteFirestoreDocumentViaRest,
  getFirestoreDocumentViaRest,
  isClientOfflineError,
  patchFirestoreDocumentViaRest,
  probeFirestoreConnectionViaRest,
  resetFirestoreRestProxyPreference,
  setFirestoreDocumentViaRest,
  syncAccountDocumentViaRest,
  toFirestoreProxyUrl,
} from "../src/lib/firestore-rest-fallback";

describe("Firestore long-polling configuration and REST offline fallback", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("configures experimentalForceLongPolling for browser Firestore without switching databaseId", () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), "src/lib/firebase.ts"), "utf8");
    expect(source).toContain("initializeFirestore");
    expect(source).toContain("experimentalForceLongPolling: true");
    expect(source).toContain("existingConfig.firestoreDatabaseId");
  });

  it("detects client-offline and backend-unreachable errors accurately without matching permission-denied", () => {
    expect(
      isClientOfflineError(new Error("Failed to get document because the client is offline.")),
    ).toBe(true);
    expect(
      isClientOfflineError(
        new Error(
          "Could not reach Cloud Firestore backend. Backend didn't respond within 10 seconds.",
        ),
      ),
    ).toBe(true);
    expect(isClientOfflineError({ code: "unavailable", message: "transient" })).toBe(true);
    expect(
      isClientOfflineError({
        code: "permission-denied",
        message: "Missing or insufficient permissions.",
      }),
    ).toBe(false);
  });

  it("treats document-level 404 NOT_FOUND as reachable (missing doc) and database-level errors as unreachable", async () => {
    const missingDocFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 404,
              message: 'Document "projects/p/databases/d/documents/test/connection" not found.',
              status: "NOT_FOUND",
            },
          }),
          { status: 404 },
        ),
    ) as unknown as typeof fetch;

    expect(await probeFirestoreConnectionViaRest(missingDocFetch)).toBe(true);

    const missingDbFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 404,
              message: "Database (default) does not exist.",
              status: "NOT_FOUND",
            },
          }),
          { status: 404 },
        ),
    ) as unknown as typeof fetch;

    expect(await probeFirestoreConnectionViaRest(missingDbFetch)).toBe(false);
  });

  it("decodes Firestore REST document payloads cleanly", async () => {
    expect(
      decodeFirestoreRestFields({
        username: { stringValue: "abdessamed" },
        verified: { booleanValue: true },
        qr_margin: { integerValue: "4" },
        bio: { nullValue: null },
        providers: { arrayValue: { values: [{ stringValue: "google" }] } },
      }),
    ).toEqual({
      username: "abdessamed",
      verified: true,
      qr_margin: 4,
      bio: null,
      providers: ["google"],
    });

    const foundFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            name: "projects/p/databases/d/documents/profiles/uid-1",
            fields: {
              id: { stringValue: "uid-1" },
              username: { stringValue: "abdessamed" },
            },
          }),
          { status: 200 },
        ),
    ) as unknown as typeof fetch;

    const res = await getFirestoreDocumentViaRest("profiles", "uid-1", undefined, foundFetch);
    expect(res).toEqual({
      ok: true,
      exists: true,
      id: "uid-1",
      data: { id: "uid-1", username: "abdessamed" },
    });
  });

  it("syncs account documents via REST commit with REQUEST_TIME transforms when updating existing accounts", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.includes(":commit")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          writes?: Array<{
            update?: { fields?: Record<string, unknown> };
            updateTransforms?: Array<{ fieldPath: string; setToServerValue: string }>;
          }>;
        };
        expect(body.writes?.[0]?.updateTransforms).toEqual([
          { fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" },
        ]);
        expect(body.writes?.[0]?.update?.fields?.["providers"]).toEqual({
          arrayValue: { values: [{ stringValue: "email" }, { stringValue: "google" }] },
        });
        return new Response("{}", { status: 200 });
      }
      return new Response(
        JSON.stringify({
          name: "projects/p/databases/d/documents/accounts/uid-1",
          fields: {
            id: { stringValue: "uid-1" },
            email: { stringValue: "user@example.com" },
            providers: { arrayValue: { values: [{ stringValue: "email" }] } },
            username: { stringValue: "creator" },
          },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const ok = await syncAccountDocumentViaRest({
      uid: "uid-1",
      email: "user@example.com",
      displayName: "Creator",
      username: null,
      providers: ["google"],
      bearerToken: "id-token-123",
      fetchImpl: fetchMock,
    });

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("falls back to same-origin /api/firebase-proxy/firestore in the browser when direct requests fail", async () => {
    resetFirestoreRestProxyPreference();
    const docUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/profiles/u1?key=${firebaseConfig.apiKey}`;
    expect(toFirestoreProxyUrl(docUrl)).toBe(
      `/api/firebase-proxy/firestore/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/profiles/u1?key=${firebaseConfig.apiKey}`,
    );
    expect(toFirestoreProxyUrl("https://evil.example/v1/projects/x")).toBeNull();

    const hadWindow = "window" in globalThis;
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {};
    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const target = String(input);
      calledUrls.push(target);
      if (target.startsWith("https://firestore.googleapis.com/")) {
        throw new TypeError("Failed to fetch");
      }
      return new Response(
        JSON.stringify({
          name: `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/profiles/u1`,
          fields: { id: { stringValue: "u1" }, username: { stringValue: "abdessamed" } },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    try {
      const res = await getFirestoreDocumentViaRest("profiles", "u1", undefined, fetchMock);
      expect(res).toEqual({
        ok: true,
        exists: true,
        id: "u1",
        data: { id: "u1", username: "abdessamed" },
      });
      expect(calledUrls).toHaveLength(2);
      expect(calledUrls[0]).toMatch(/^https:\/\/firestore\.googleapis\.com\//);
      expect(calledUrls[1]).toMatch(/^\/api\/firebase-proxy\/firestore\//);
    } finally {
      if (hadWindow) {
        (globalThis as { window?: unknown }).window = prevWindow;
      } else {
        delete (globalThis as { window?: unknown }).window;
      }
      resetFirestoreRestProxyPreference();
    }
  });

  it("commits profile patches, decoration sets, and deletes over REST with server timestamps", async () => {
    const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      requests.push({
        url: String(input),
        body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      });
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    expect(
      await patchFirestoreDocumentViaRest(
        "profiles",
        "uid-1",
        { card_background_color: "#18181B", bio: null },
        "token-abc",
        { fetchImpl: fetchMock },
      ),
    ).toBe(true);
    expect(
      await setFirestoreDocumentViaRest(
        "profile_decorations",
        "uid-1",
        { user_id: "uid-1", icon_id: "cats-grin", icon_color: null },
        "token-abc",
        { fetchImpl: fetchMock },
      ),
    ).toBe(true);
    expect(
      await deleteFirestoreDocumentViaRest("profile_decorations", "uid-1", "token-abc", fetchMock),
    ).toBe(true);

    expect(requests).toHaveLength(3);
    const patchWrite = (requests[0]!.body["writes"] as Array<Record<string, unknown>>)[0]!;
    expect(patchWrite["currentDocument"]).toEqual({ exists: true });
    expect(patchWrite["updateMask"]).toEqual({
      fieldPaths: ["card_background_color", "bio"],
    });
    expect(patchWrite["updateTransforms"]).toEqual([
      { fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" },
    ]);
    const setWrite = (requests[1]!.body["writes"] as Array<Record<string, unknown>>)[0]!;
    expect(setWrite["updateTransforms"]).toEqual([
      { fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" },
    ]);
    const deleteWrite = (requests[2]!.body["writes"] as Array<Record<string, unknown>>)[0]!;
    expect(deleteWrite["delete"]).toMatch(/\/documents\/profile_decorations\/uid-1$/);
  });
});
