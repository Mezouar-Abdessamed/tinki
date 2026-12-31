import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";

import { FEEDBACK_ADMIN_UID, isAdminUid, isFeedbackAdmin } from "@/lib/feedbacks-logic";
import {
  buildAnnouncementPushPayload,
  buildFeedbackReplyPushPayload,
  GENERIC_FEEDBACK_REPLY_PUSH_BODY,
  GENERIC_FEEDBACK_REPLY_PUSH_TITLE,
  isAllowedPushEndpoint,
  isDeadPushStatusCode,
  PUSH_TARGET_PATH,
  pushSendBodySchema,
  pushSubscriptionBodySchema,
} from "@/lib/web-push-logic";
import { handleApiOrMediaRequest } from "@/server/api-router.server";
import {
  computePushSubscriptionDocId,
  getVapidConfig,
  sendPushNotificationBatch,
} from "@/server/web-push.server";

const TEST_VAPID = {
  publicKey:
    "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U",
  privateKey: "test-private-key-placeholder",
  subject: "mailto:admin@example.com",
};

describe("Web Push validation & server-side security", () => {
  it("accepts only approved HTTPS push service endpoints", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc123456")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/QABCD1234567890")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(
      true,
    );
    expect(isAllowedPushEndpoint("https://wns2-bl2p.notify.windows.com/w/?token=abc")).toBe(true);

    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isAllowedPushEndpoint("https://localhost/push")).toBe(false);
    expect(isAllowedPushEndpoint("https://127.0.0.1/push")).toBe(false);
    expect(isAllowedPushEndpoint("https://evil.example.com/hook")).toBe(false);
    expect(isAllowedPushEndpoint("https://user:pass@fcm.googleapis.com/fcm/send/abc")).toBe(false);
  });

  it("enforces strict { type, id } payload on /api/push/send", () => {
    expect(pushSendBodySchema.safeParse({ type: "announcement", id: "ann-123" }).success).toBe(
      true,
    );
    expect(pushSendBodySchema.safeParse({ type: "feedback_reply", id: "fb_456" }).success).toBe(
      true,
    );

    expect(
      pushSendBodySchema.safeParse({
        type: "announcement",
        id: "ann-123",
        title: "Spoofed",
      }).success,
    ).toBe(false);
    expect(
      pushSendBodySchema.safeParse({
        type: "feedback_reply",
        id: "fb-1",
        body: "Injected",
        url: "https://evil.test",
      }).success,
    ).toBe(false);
    expect(
      pushSendBodySchema.safeParse({ type: "announcement", id: "../etc/passwd" }).success,
    ).toBe(false);
  });

  it("validates push subscription payload strictly", () => {
    expect(
      pushSubscriptionBodySchema.safeParse({
        endpoint: "https://web.push.apple.com/QABCD1234567890",
        keys: { p256dh: "B".repeat(40), auth: "A".repeat(16) },
      }).success,
    ).toBe(true);
    expect(
      pushSubscriptionBodySchema.safeParse({
        endpoint: "https://web.push.apple.com/QABCD1234567890",
        keys: { p256dh: "B".repeat(40), auth: "A".repeat(16) },
        extra: true,
      }).success,
    ).toBe(false);
  });

  it("builds generic feedback reply payload without reply text and fixed same-origin path", () => {
    const replyPayload = buildFeedbackReplyPushPayload("fb-42");
    expect(replyPayload).toEqual({
      title: GENERIC_FEEDBACK_REPLY_PUSH_TITLE,
      body: GENERIC_FEEDBACK_REPLY_PUSH_BODY,
      url: PUSH_TARGET_PATH,
      tag: "feedback-reply-fb-42",
    });

    const annPayload = buildAnnouncementPushPayload("ann-9", {
      title: "Launch update",
      message: "New feature is live!",
      active: true,
    });
    expect(annPayload).toEqual({
      title: "Launch update",
      body: "New feature is live!",
      url: "/dashboard",
      tag: "announcement-ann-9",
    });
    expect(
      buildAnnouncementPushPayload("ann-off", {
        title: "Hidden",
        message: "Inactive",
        active: false,
      }),
    ).toBeNull();
  });

  it("enforces admin UID strictly on server and client", () => {
    expect(isAdminUid(FEEDBACK_ADMIN_UID)).toBe(true);
    expect(isAdminUid("other-uid")).toBe(false);
    expect(isFeedbackAdmin({ id: FEEDBACK_ADMIN_UID, username: "anything" })).toBe(true);
    expect(isFeedbackAdmin({ id: "spoof-uid", username: "abdessamed" })).toBe(false);
  });

  it("deletes only 404/410 push subscriptions and logs 401/403 without deleting them", async () => {
    expect(isDeadPushStatusCode(401)).toBe(false);
    expect(isDeadPushStatusCode(403)).toBe(false);
    expect(isDeadPushStatusCode(404)).toBe(true);
    expect(isDeadPushStatusCode(410)).toBe(true);
    expect(isDeadPushStatusCode(500)).toBe(false);

    const subs = [
      {
        id: "sub-ok",
        userId: "u1",
        endpoint: "https://web.push.apple.com/ok-1234567890",
        keys: { p256dh: "p".repeat(32), auth: "a".repeat(16) },
      },
      {
        id: "sub-gone",
        userId: "u2",
        endpoint: "https://web.push.apple.com/gone-1234567890",
        keys: { p256dh: "p".repeat(32), auth: "a".repeat(16) },
      },
      {
        id: "sub-unauth",
        userId: "u5",
        endpoint: "https://fcm.googleapis.com/fcm/send/unauth-1234567890",
        keys: { p256dh: "p".repeat(32), auth: "a".repeat(16) },
      },
      {
        id: "sub-forbidden",
        userId: "u4",
        endpoint: "https://fcm.googleapis.com/fcm/send/forbidden-1234567890",
        keys: { p256dh: "p".repeat(32), auth: "a".repeat(16) },
      },
      {
        id: "sub-err",
        userId: "u3",
        endpoint: "https://web.push.apple.com/err-1234567890",
        keys: { p256dh: "p".repeat(32), auth: "a".repeat(16) },
      },
    ];

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const result = await sendPushNotificationBatch(
        subs,
        buildFeedbackReplyPushPayload("fb-1"),
        TEST_VAPID,
        {
          sendImpl: async (sub) => {
            if (sub.endpoint.includes("gone")) {
              throw { statusCode: 410 };
            }
            if (sub.endpoint.includes("unauth")) {
              throw { statusCode: 401 };
            }
            if (sub.endpoint.includes("forbidden")) {
              throw { statusCode: 403 };
            }
            if (sub.endpoint.includes("err")) {
              throw { statusCode: 503 };
            }
          },
        },
      );

      expect(result).toEqual({
        total: 5,
        sent: 1,
        failed: 3,
        deadSubscriptionIds: ["sub-gone"],
      });
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("[web-push]"), {
        statusCode: 401,
      });
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("[web-push]"), {
        statusCode: 403,
      });
      expect(warnSpy).toHaveBeenCalledWith("[web-push] delivery failed", {
        statusCode: 503,
      });
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("validates matching VAPID EC keypair and subject URL in getVapidConfig", () => {
    const pairA = generateVAPIDKeys();
    const pairB = generateVAPIDKeys();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      expect(
        getVapidConfig({
          VAPID_PUBLIC_KEY: pairA.publicKey,
          VAPID_PRIVATE_KEY: pairA.privateKey,
          VAPID_SUBJECT: "mailto:admin@example.com",
        }),
      ).toEqual({
        publicKey: pairA.publicKey,
        privateKey: pairA.privateKey,
        subject: "mailto:admin@example.com",
      });

      expect(
        getVapidConfig({
          VAPID_PUBLIC_KEY: pairA.publicKey,
          VAPID_PRIVATE_KEY: pairB.privateKey,
          VAPID_SUBJECT: "mailto:admin@example.com",
        }),
      ).toBeNull();

      expect(
        getVapidConfig({
          VAPID_PUBLIC_KEY: pairA.publicKey,
          VAPID_PRIVATE_KEY: pairA.privateKey,
          VAPID_SUBJECT: "http://insecure.example.com",
        }),
      ).toBeNull();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("blocks non-admin callers on POST /api/push/send and never leaks VAPID private key", async () => {
    const cfgRes = await handleApiOrMediaRequest(
      new Request("https://tinki.test/api/push/config", { method: "GET" }),
      { vapidConfig: TEST_VAPID, useLocalStore: false },
    );
    expect(cfgRes?.status).toBe(200);
    const cfgJson = (await cfgRes?.json()) as { configured: boolean; publicKey: string };
    expect(cfgJson).toEqual({ configured: true, publicKey: TEST_VAPID.publicKey });
    expect(JSON.stringify(cfgJson)).not.toContain(TEST_VAPID.privateKey);

    const unauthRes = await handleApiOrMediaRequest(
      new Request("https://tinki.test/api/push/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "announcement", id: "ann-1" }),
      }),
      { vapidConfig: TEST_VAPID, useLocalStore: false },
    );
    expect(unauthRes?.status).toBe(401);

    const forbiddenRes = await handleApiOrMediaRequest(
      new Request("https://tinki.test/api/push/send", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer user-token",
        },
        body: JSON.stringify({ type: "announcement", id: "ann-1" }),
      }),
      {
        vapidConfig: TEST_VAPID,
        useLocalStore: false,
        verifyFirebaseToken: async () => ({
          uid: "non-admin-uid",
          email: "user@example.com",
        }),
      },
    );
    expect(forbiddenRes?.status).toBe(403);
  });

  it("reads feedback_replies doc on server, sends generic payload only, and cleans up dead subscriptions", async () => {
    const secretReplyText = "PRIVATE_ADMIN_REPLY_TEXT_DO_NOT_LEAK";
    const capturedPayloads: Array<{ title: string; body: string; url: string; tag: string }> = [];
    let deletedDocIds: string[] = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/documents/feedback_replies/fb-99")) {
        return new Response(
          JSON.stringify({
            fields: {
              recipient_id: { stringValue: "recipient-uid-1" },
              message: { stringValue: secretReplyText },
              feedback_excerpt: { stringValue: "SECRET_USER_FEEDBACK" },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes(":runQuery")) {
        return new Response(
          JSON.stringify([
            {
              document: {
                name: "projects/p/databases/d/documents/push_subscriptions/dead-sub-1",
                fields: {
                  id: { stringValue: "dead-sub-1" },
                  user_id: { stringValue: "recipient-uid-1" },
                  endpoint: { stringValue: "https://web.push.apple.com/dead-123456" },
                  keys: {
                    mapValue: {
                      fields: {
                        p256dh: { stringValue: "p".repeat(32) },
                        auth: { stringValue: "a".repeat(16) },
                      },
                    },
                  },
                },
              },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes(":commit")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          writes?: Array<{ delete?: string }>;
        };
        deletedDocIds = (body.writes ?? []).map((w) => w.delete ?? "");
        return new Response(JSON.stringify({ writeResults: [{}] }), { status: 200 });
      }
      return new Response("not found", { status: 404 });
    });

    const res = await handleApiOrMediaRequest(
      new Request("https://tinki.test/api/push/send", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer admin-token",
        },
        body: JSON.stringify({ type: "feedback_reply", id: "fb-99" }),
      }),
      {
        vapidConfig: TEST_VAPID,
        useLocalStore: false,
        firestoreFetch: mockFetch as typeof fetch,
        verifyFirebaseToken: async () => ({
          uid: FEEDBACK_ADMIN_UID,
          email: "admin@example.com",
        }),
        sendPushBatch: async (_subs, payload) => {
          capturedPayloads.push(payload);
          return { total: 1, sent: 0, failed: 0, deadSubscriptionIds: ["dead-sub-1"] };
        },
      },
    );

    expect(res?.status).toBe(200);
    expect(await res?.json()).toEqual({ ok: true, total: 1, sent: 0, removed: 1, failed: 0 });
    expect(capturedPayloads).toHaveLength(1);
    expect(capturedPayloads[0]?.title).toBe(GENERIC_FEEDBACK_REPLY_PUSH_TITLE);
    expect(capturedPayloads[0]?.body).toBe(GENERIC_FEEDBACK_REPLY_PUSH_BODY);
    expect(capturedPayloads[0]?.url).toBe("/dashboard");
    expect(JSON.stringify(capturedPayloads[0])).not.toContain(secretReplyText);
    expect(JSON.stringify(capturedPayloads[0])).not.toContain("SECRET_USER_FEEDBACK");
    expect(deletedDocIds.some((path) => path.endsWith("/push_subscriptions/dead-sub-1"))).toBe(
      true,
    );
  });

  it("keys subscription doc IDs by userId and endpoint to prevent cross-user collisions", () => {
    const endpoint = "https://fcm.googleapis.com/fcm/send/shared-device-token";
    expect(computePushSubscriptionDocId("user-a", endpoint)).not.toBe(
      computePushSubscriptionDocId("user-b", endpoint),
    );
    expect(computePushSubscriptionDocId("user-a", endpoint)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("enforces admin UID and push_subscriptions cleanup in rules and account deletion", () => {
    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    const isFeedbackAdminMatch = rules.match(/function isFeedbackAdmin\(\)\s*\{[\s\S]*?\}/);
    expect(isFeedbackAdminMatch).not.toBeNull();
    expect(isFeedbackAdminMatch?.[0]).toContain(`request.auth.uid == '${FEEDBACK_ADMIN_UID}'`);
    expect(isFeedbackAdminMatch?.[0]).not.toContain("username");
    expect(rules).toContain("match /push_subscriptions/{subscriptionId}");

    const repo = readFileSync(resolve(process.cwd(), "src/lib/firestore-repository.ts"), "utf8");
    expect(repo).toContain('collection(db, "push_subscriptions")');

    const rest = readFileSync(
      resolve(process.cwd(), "src/server/firestore-public-rest.server.ts"),
      "utf8",
    );
    expect(rest).toContain('runFirestoreStructuredQueryRest("push_subscriptions", "user_id", uid');
  });

  it("provides a valid Web App Manifest and push-only service worker", () => {
    const manifest = JSON.parse(
      readFileSync(resolve(process.cwd(), "public/manifest.webmanifest"), "utf8"),
    ) as {
      display: string;
      short_name: string;
      icons: Array<{ sizes: string; purpose: string }>;
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.icons.some((i) => i.sizes === "192x192" && i.purpose === "any")).toBe(true);
    expect(manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(
      true,
    );

    const sw = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
    expect(sw).toContain('addEventListener("push"');
    expect(sw).toContain('addEventListener("notificationclick"');
    expect(sw).not.toContain('addEventListener("fetch"');
  });
});
