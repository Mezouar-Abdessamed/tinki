import { z } from "zod";

export const PUSH_SUBSCRIPTIONS_COLLECTION = "push_subscriptions";
export const PUSH_TARGET_PATH = "/dashboard";
export const GENERIC_FEEDBACK_REPLY_PUSH_TITLE = "New reply from Tinki team";
export const GENERIC_FEEDBACK_REPLY_PUSH_BODY =
  "Open your notifications to read the reply to your feedback.";

const ALLOWED_EXACT_PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
]);

const ALLOWED_PUSH_HOST_SUFFIXES = [
  ".push.apple.com",
  ".notify.windows.com",
  ".push.samsungosp.com",
  ".push.services.mozilla.com",
];

const FIRESTORE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function isAllowedPushEndpoint(rawUrl: string): boolean {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (trimmed.length < 16 || trimmed.length > 1024) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== "443") return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local")) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return false;

  if (ALLOWED_EXACT_PUSH_HOSTS.has(host)) return true;
  return ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export const pushSubscriptionBodySchema = z
  .object({
    endpoint: z
      .string()
      .trim()
      .min(16)
      .max(1024)
      .refine((val) => isAllowedPushEndpoint(val), {
        message: "Push subscription endpoint is not supported",
      }),
    keys: z
      .object({
        p256dh: z.string().trim().min(16).max(256),
        auth: z.string().trim().min(8).max(128),
      })
      .strict(),
  })
  .strict();

export const pushUnsubscribeBodySchema = z
  .object({
    endpoint: z
      .string()
      .trim()
      .min(16)
      .max(1024)
      .refine((val) => isAllowedPushEndpoint(val), {
        message: "Push subscription endpoint is not supported",
      }),
  })
  .strict();

export const pushSendBodySchema = z
  .object({
    type: z.enum(["announcement", "feedback_reply"]),
    id: z.string().trim().regex(FIRESTORE_ID_RE, "Invalid notification document ID"),
  })
  .strict();

export type PushSubscriptionPayload = z.infer<typeof pushSubscriptionBodySchema>;
export type PushSendRequestBody = z.infer<typeof pushSendBodySchema>;

export interface WebPushMessagePayload {
  title: string;
  body: string;
  url: typeof PUSH_TARGET_PATH;
  tag: string;
}

export function buildAnnouncementPushPayload(
  id: string,
  doc: Record<string, unknown>,
): WebPushMessagePayload | null {
  if (doc["active"] === false) return null;
  const rawTitle = typeof doc["title"] === "string" ? doc["title"].trim() : "";
  const rawMessage = typeof doc["message"] === "string" ? doc["message"].trim() : "";
  if (!rawTitle || !rawMessage) return null;

  return {
    title: rawTitle.slice(0, 120),
    body: rawMessage.slice(0, 240),
    url: PUSH_TARGET_PATH,
    tag: `announcement-${id}`,
  };
}

export function buildFeedbackReplyPushPayload(id: string): WebPushMessagePayload {
  return {
    title: GENERIC_FEEDBACK_REPLY_PUSH_TITLE,
    body: GENERIC_FEEDBACK_REPLY_PUSH_BODY,
    url: PUSH_TARGET_PATH,
    tag: `feedback-reply-${id}`,
  };
}

export function isDeadPushStatusCode(statusCode: unknown): boolean {
  return statusCode === 404 || statusCode === 410;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
