import crypto from "node:crypto";
import { sendNotification } from "web-push";

import { isDeadPushStatusCode, type WebPushMessagePayload } from "@/lib/web-push-logic";

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface StoredPushSubscription {
  id: string;
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushBatchResult {
  total: number;
  sent: number;
  failed: number;
  deadSubscriptionIds: string[];
}

export type SendWebPushFn = (
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string,
  options: { vapidDetails: VapidConfig; TTL: number },
) => Promise<unknown>;

function normalizeVapidSubject(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("mailto:") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return "";
}

export function getVapidConfig(env: NodeJS.ProcessEnv = process.env): VapidConfig | null {
  const publicKey = (env["VAPID_PUBLIC_KEY"] ?? "").trim();
  const privateKey = (env["VAPID_PRIVATE_KEY"] ?? "").trim();
  const subject = normalizeVapidSubject(env["VAPID_SUBJECT"] ?? "");

  if (!publicKey || !privateKey || !subject) {
    return null;
  }

  return { publicKey, privateKey, subject };
}

export function computePushSubscriptionDocId(userId: string, endpoint: string): string {
  return crypto.createHash("sha256").update(`${userId}:${endpoint}`).digest("hex");
}

const DEFAULT_BATCH_CONCURRENCY = 10;
const PUSH_TTL_SECONDS = 60 * 60 * 24;

export async function sendPushNotificationBatch(
  subscriptions: readonly StoredPushSubscription[],
  payload: WebPushMessagePayload,
  vapidConfig: VapidConfig,
  options: {
    sendImpl?: SendWebPushFn | undefined;
    concurrency?: number | undefined;
  } = {},
): Promise<PushBatchResult> {
  const sendImpl: SendWebPushFn =
    options.sendImpl ?? ((sub, body, opts) => sendNotification(sub, body, opts));
  const concurrency = Math.max(1, Math.min(25, options.concurrency ?? DEFAULT_BATCH_CONCURRENCY));
  const serializedPayload = JSON.stringify(payload);

  let sent = 0;
  let failed = 0;
  const deadSubscriptionIds: string[] = [];

  for (let i = 0; i < subscriptions.length; i += concurrency) {
    const chunk = subscriptions.slice(i, i + concurrency);
    const settled = await Promise.allSettled(
      chunk.map((sub) =>
        sendImpl(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          serializedPayload,
          {
            vapidDetails: vapidConfig,
            TTL: PUSH_TTL_SECONDS,
          },
        ),
      ),
    );

    for (let j = 0; j < settled.length; j += 1) {
      const outcome = settled[j];
      const sub = chunk[j];
      if (!outcome || !sub) continue;

      if (outcome.status === "fulfilled") {
        sent += 1;
      } else {
        const err = outcome.reason as { statusCode?: unknown } | null;
        if (isDeadPushStatusCode(err?.statusCode)) {
          deadSubscriptionIds.push(sub.id);
        } else {
          failed += 1;
          console.warn("[web-push] delivery failed", {
            statusCode: typeof err?.statusCode === "number" ? err.statusCode : undefined,
          });
        }
      }
    }
  }

  return {
    total: subscriptions.length,
    sent,
    failed,
    deadSubscriptionIds,
  };
}
