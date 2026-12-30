// Push-only Service Worker for Tinki.
// Intentionally does NOT register a fetch handler so pages, API calls, media,
// and Firebase Auth flows are never intercepted or served stale from cache.

function toSafeSameOriginPath(rawUrl) {
  if (typeof rawUrl !== "string") return "/dashboard";
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/dashboard";
  if (trimmed.includes("\\") || /[\u0000-\u001f]/.test(trimmed)) return "/dashboard";
  return trimmed;
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json() || {};
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.trim().slice(0, 120)
      : "Tinki";
  const body =
    typeof payload.body === "string" && payload.body.trim()
      ? payload.body.trim().slice(0, 240)
      : "You have a new notification in Tinki.";
  const targetPath = toSafeSameOriginPath(payload.url);
  const tag =
    typeof payload.tag === "string" && /^[a-zA-Z0-9_-]{1,160}$/.test(payload.tag)
      ? payload.tag
      : "tinki-notification";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/icons/pwa-192x192.png",
      badge: "/icons/pwa-192x192.png",
      data: { url: targetPath },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = toSafeSameOriginPath(event.notification?.data?.url);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client && client.url.startsWith(self.location.origin)) {
          if ("navigate" in client && client.url !== targetUrl) {
            return client.navigate(targetUrl).then((navigated) => (navigated || client).focus());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
