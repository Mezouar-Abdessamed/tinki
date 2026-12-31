import { isIosDevice, isIosStandaloneMode } from "@/lib/firebase-auth-helpers";
import { urlBase64ToUint8Array } from "@/lib/web-push-logic";

export type PushEnvironmentStatus = "unsupported" | "ios-needs-install" | "ready";

export interface PushServerConfig {
  configured: boolean;
  publicKey: string | null;
}

export interface PushSendResponse {
  ok: boolean;
  total: number;
  sent: number;
  removed: number;
  failed: number;
  notConfigured?: boolean;
  error?: string;
}

const SW_SCRIPT_PATH = "/sw.js";

export function getPushEnvironmentStatus(): PushEnvironmentStatus {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "unsupported";
  }

  const ua = navigator.userAgent ?? "";
  const maxTouchPoints = navigator.maxTouchPoints ?? 0;
  const platform = navigator.platform ?? "";
  const isIos = isIosDevice(ua, maxTouchPoints, platform);

  if (isIos) {
    const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const displayStandalone =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches;
    if (!isIosStandaloneMode(ua, navStandalone, displayStandalone, maxTouchPoints, platform)) {
      return "ios-needs-install";
    }
  }

  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }

  return "ready";
}

export async function fetchPushConfig(): Promise<PushServerConfig> {
  try {
    const res = await fetch("/api/push/config", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) {
      return { configured: false, publicKey: null };
    }
    const data = (await res.json()) as { configured?: unknown; publicKey?: unknown };
    const configured =
      data.configured === true && typeof data.publicKey === "string" && Boolean(data.publicKey);
    return {
      configured,
      publicKey: configured ? (data.publicKey as string) : null,
    };
  } catch {
    return { configured: false, publicKey: null };
  }
}

async function getCurrentFirebaseIdToken(): Promise<string | null> {
  try {
    const { auth } = await import("@/lib/firestore-repository");
    const user = auth.currentUser;
    if (!user) return null;
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration(SW_SCRIPT_PATH);
    if (!registration?.pushManager) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

function serializeSubscription(sub: PushSubscription): {
  endpoint: string;
  keys: { p256dh: string; auth: string };
} {
  const raw = sub.toJSON();
  const endpoint = typeof raw.endpoint === "string" ? raw.endpoint : sub.endpoint;
  const p256dh = typeof raw.keys?.["p256dh"] === "string" ? raw.keys["p256dh"] : "";
  const auth = typeof raw.keys?.["auth"] === "string" ? raw.keys["auth"] : "";
  if (!endpoint || !p256dh || !auth) {
    throw new Error("Browser returned an incomplete push subscription");
  }
  return {
    endpoint,
    keys: { p256dh, auth },
  };
}

export function doesPushSubscriptionMatchKey(
  subscription: PushSubscription,
  publicKey: string,
): boolean {
  const existingKey = subscription.options?.applicationServerKey;
  if (!existingKey) return true;
  try {
    const expectedBytes = urlBase64ToUint8Array(publicKey);
    const existingBytes = new Uint8Array(existingKey);
    return (
      existingBytes.length === expectedBytes.length &&
      existingBytes.every((byte, idx) => byte === expectedBytes[idx])
    );
  } catch {
    return false;
  }
}

export async function subscribeToWebPush(publicKey: string): Promise<
  | { ok: true; subscription: PushSubscription }
  | {
      ok: false;
      reason: "denied" | "dismissed" | "auth" | "server" | "unsupported";
      message?: string;
    }
> {
  const envStatus = getPushEnvironmentStatus();
  if (envStatus !== "ready") {
    return { ok: false, reason: "unsupported" };
  }

  // Request permission first inside the user gesture so iOS Safari/PWA displays the prompt.
  const permission =
    Notification.permission === "granted" ? "granted" : await Notification.requestPermission();

  if (permission === "denied") {
    return { ok: false, reason: "denied" };
  }
  if (permission !== "granted") {
    return { ok: false, reason: "dismissed" };
  }

  const token = await getCurrentFirebaseIdToken();
  if (!token) {
    return { ok: false, reason: "auth" };
  }

  const registration = await navigator.serviceWorker.register(SW_SCRIPT_PATH, { scope: "/" });
  const readyRegistration = await navigator.serviceWorker.ready;
  const activeReg = readyRegistration || registration;

  const applicationServerKey = urlBase64ToUint8Array(publicKey);
  let subscription = await activeReg.pushManager.getSubscription();
  if (subscription && !doesPushSubscriptionMatchKey(subscription, publicKey)) {
    await subscription.unsubscribe().catch(() => false);
    subscription = null;
  }
  if (!subscription) {
    subscription = await activeReg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
    });
  }

  const payload = serializeSubscription(subscription);
  const res = await fetch("/api/push/subscription", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
    await subscription.unsubscribe().catch(() => false);
    return {
      ok: false,
      reason: "server",
      ...(errBody?.error ? { message: errBody.error } : {}),
    };
  }

  return { ok: true, subscription };
}

export async function unsubscribeFromWebPush(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return false;

  const subscription = await getActivePushSubscription();
  if (!subscription) return false;

  const endpoint = subscription.endpoint;
  const token = await getCurrentFirebaseIdToken();

  if (token && endpoint) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    try {
      await fetch("/api/push/subscription", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ endpoint }),
        signal: controller.signal,
      });
    } catch {
      /* best-effort remote cleanup so logout is never blocked */
    } finally {
      window.clearTimeout(timer);
    }
  }

  try {
    await subscription.unsubscribe();
  } catch {
    return false;
  }
  return true;
}

export async function triggerPushNotification(
  type: "announcement" | "feedback_reply",
  id: string,
): Promise<PushSendResponse> {
  const token = await getCurrentFirebaseIdToken();
  if (!token) {
    return { ok: false, total: 0, sent: 0, removed: 0, failed: 0, error: "Not authenticated" };
  }

  try {
    const res = await fetch("/api/push/send", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ type, id }),
    });
    const body = (await res.json().catch(() => null)) as {
      ok?: boolean;
      total?: number;
      sent?: number;
      removed?: number;
      failed?: number;
      code?: string;
      error?: string;
    } | null;

    if (!res.ok) {
      return {
        ok: false,
        total: 0,
        sent: 0,
        removed: 0,
        failed: 0,
        ...(body?.code === "push_not_configured" ? { notConfigured: true } : {}),
        ...(body?.error ? { error: body.error } : {}),
      };
    }

    return {
      ok: true,
      total: Number(body?.total ?? 0),
      sent: Number(body?.sent ?? 0),
      removed: Number(body?.removed ?? 0),
      failed: Number(body?.failed ?? 0),
    };
  } catch {
    return {
      ok: false,
      total: 0,
      sent: 0,
      removed: 0,
      failed: 0,
      error: "Could not send push notifications",
    };
  }
}
