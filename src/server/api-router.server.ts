import crypto from "node:crypto";
import net from "node:net";

import { aggregateAnalyticsEvents, parseAnalyticsRange } from "@/lib/analytics-aggregate";
import {
  firstError,
  profileEventBodySchema,
  saveSocialLinkSettingsBodySchema,
  usernameSchema,
} from "@/lib/profile-validation";
import {
  normalizeOgUsername,
  resolveOgActiveSocialPlatforms,
  resolveOgImageFormat,
} from "@/lib/og-image-logic";
import { isAdminUid } from "@/lib/feedbacks-logic";
import { isBlockedPublicPath } from "@/lib/hidden-paths";
import {
  createMaintenanceResponse,
  getMaintenanceMessage,
  getMaintenanceRetryAfterSeconds,
  isMaintenanceModeEnabled,
} from "@/lib/maintenance";
import { isBackgroundStoragePath, resolvePublicAppOrigin } from "@/lib/profiles";
import { isPublicPageCurrentlyDisabled } from "@/lib/public-page-status-logic";
import {
  buildAnnouncementPushPayload,
  buildFeedbackReplyPushPayload,
  pushSendBodySchema,
  pushSubscriptionBodySchema,
  pushUnsubscribeBodySchema,
  type WebPushMessagePayload,
} from "@/lib/web-push-logic";
import {
  assertRecentGoogleAuth,
  deleteFirebaseAuthUserServer,
  sendFirebasePasswordResetEmailServer,
  signInFirebaseEmailPasswordServer,
  verifyFirebaseIdToken,
  type GoogleTokenClaims,
} from "./firebase-token-verifier.server";
import { handleFirebaseProxyRequest } from "./firebase-proxy.server";
import {
  formatSseEvent,
  helpChatBodySchema,
  logHelpChatError,
  mapGeminiError,
  streamHelpChat as defaultStreamHelpChat,
  type HelpChatErrorLog,
  type HelpChatInput,
  type HelpChatResult,
} from "./help-chat.server";
import {
  extractCountryFromHeaders,
  normalizePublicIp,
  resolveCountryFromIp,
} from "./ip-country.server";
import {
  createProfileEventRest,
  deletePushSubscriptionRest,
  deletePushSubscriptionsByIdsRest,
  deleteUserDataFromFirestoreRest,
  fetchCustomLinkByIdRest,
  fetchFeedbackReplyDocRest,
  fetchNotificationDocRest,
  fetchPublicPageStatusRest,
  fetchVerifiedBadgeColorRest,
  getProfileByIdRest,
  getProfileByUsernameRest,
  getUsernameClaimRest,
  listCustomLinksRest,
  listPushSubscriptionsRest,
  listSocialLinkSettingsRest,
  readMediaFromFirestoreRest,
  upsertPushSubscriptionRest,
} from "./firestore-public-rest.server";
import {
  computePushSubscriptionDocId,
  getVapidConfig,
  sendPushNotificationBatch,
  type PushBatchResult,
  type StoredPushSubscription,
  type VapidConfig,
} from "./web-push.server";
import { renderOgCardImage, renderOgDefaultCardImage } from "./og-image.server";
import {
  buildMediaCacheControl,
  parseByteRangeHeader,
  type MediaByteCache,
} from "./media-cache.server";
import {
  detectMediaContentType,
  getStore,
  isLocalStoreEnabled,
  isMediaTypeAllowedForBucket,
  MAX_MEDIA_FILE_BYTES,
  normalizeDeclaredMediaType,
  SESSION_TTL_SECONDS,
  StoreError,
  type AuthSessionPayload,
  type PublicAuthUser,
} from "./local-fallback-store.server";

const SESSION_COOKIE = "tinki_session";
export const SESSION_COOKIE_MAX_AGE = SESSION_TTL_SECONDS;
const MAX_MEDIA_BYTES = MAX_MEDIA_FILE_BYTES;

function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function extractToken(request: Request): string | null {
  const cookies = parseCookies(request.headers.get("cookie"));
  if (cookies[SESSION_COOKIE]) {
    return cookies[SESSION_COOKIE];
  }
  const auth = request.headers.get("authorization");
  if (auth && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  return null;
}

function toClientSession(session: AuthSessionPayload): {
  expires_at: number;
  user: PublicAuthUser;
} {
  return {
    expires_at: session.expires_at,
    user: session.user,
  };
}

function isHttpsRequest(request: Request, url: URL): boolean {
  if (url.protocol === "https:") return true;
  const xfp = (request.headers.get("x-forwarded-proto") ?? "").split(",")[0]?.trim().toLowerCase();
  return xfp === "https";
}

function getExpectedOrigin(request: Request, url: URL): string {
  const forwardedHost = (request.headers.get("x-forwarded-host") ?? "").split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim() || url.host;
  const protocol = isHttpsRequest(request, url) ? "https" : url.protocol.replace(/:$/, "");
  return `${protocol}://${host}`.toLowerCase();
}

function sessionCookieHeader(request: Request, token: string, maxAgeSeconds: number): string {
  const url = new URL(request.url);
  const isSecure = process.env["NODE_ENV"] === "production" || isHttpsRequest(request, url);
  const expiresAt =
    maxAgeSeconds > 0
      ? new Date(Date.now() + maxAgeSeconds * 1000).toUTCString()
      : "Thu, 01 Jan 1970 00:00:00 GMT";
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${maxAgeSeconds}`,
    `Expires=${expiresAt}`,
    "SameSite=Lax",
    ...(isSecure ? ["Secure"] : []),
  ];
  return parts.join("; ");
}

async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new StoreError("Invalid JSON request body", 400);
  }
}

const RATE_LIMIT_SECOND_MS = 1000;
const MINUTE_MS = 60 * RATE_LIMIT_SECOND_MS;
const FIFTEEN_MINUTES_MS = 15 * MINUTE_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

type RateBucket = {
  timestamps: number[];
  windowMs: number;
};

/**
 * In-memory per-instance sliding-window rate limiter.
 *
 * NOTE: State lives in the Node/worker process memory and is NOT shared across
 * horizontally scaled instances (for strict global multi-instance enforcement,
 * back this interface with a shared store such as Redis or an Admin-SDK-backed
 * Firestore collection).
 */
export class SlidingWindowRateLimiter {
  private buckets = new Map<string, RateBucket>();

  consume(
    key: string,
    limit: number,
    windowMs: number,
    now = Date.now(),
  ): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
    const cutoff = now - windowMs;
    const existing = this.buckets.get(key);
    const active = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (active.length >= limit) {
      this.buckets.set(key, { timestamps: active, windowMs });
      const oldest = active[0] ?? now;
      const retryAfterMs = Math.max(1, oldest + windowMs - now);
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
      };
    }

    active.push(now);
    this.buckets.set(key, { timestamps: active, windowMs });

    if (this.buckets.size > 1000) {
      this.sweep(now);
    }

    return { allowed: true };
  }

  refund(key: string, timestamp: number): void {
    const existing = this.buckets.get(key);
    if (!existing) return;
    const idx = existing.timestamps.lastIndexOf(timestamp);
    if (idx === -1) return;
    existing.timestamps.splice(idx, 1);
    if (existing.timestamps.length === 0) {
      this.buckets.delete(key);
    }
  }

  clear(): void {
    this.buckets.clear();
  }

  private sweep(now: number): void {
    for (const [key, bucket] of this.buckets) {
      const latest = bucket.timestamps[bucket.timestamps.length - 1];
      if (latest === undefined || latest <= now - bucket.windowMs) {
        this.buckets.delete(key);
      }
    }
  }
}

const defaultRateLimiter = new SlidingWindowRateLimiter();

export { extractCountryFromHeaders };

/**
 * In-memory per-instance 1-hour view deduplicator keyed by (profileId, visitorId).
 * State is local to each server instance.
 */
export class HourlyViewDeduplicator {
  private lastViewedAt = new Map<string, number>();

  hasRecentView(profileId: string, visitorId: string, nowMs: number): boolean {
    const key = `${profileId}:${visitorId}`;
    const prev = this.lastViewedAt.get(key);
    if (prev === undefined) return false;
    if (nowMs - prev >= 0 && nowMs - prev < HOUR_MS) {
      return true;
    }
    if (nowMs - prev >= HOUR_MS) {
      this.lastViewedAt.delete(key);
    }
    return false;
  }

  recordView(profileId: string, visitorId: string, nowMs: number): void {
    const key = `${profileId}:${visitorId}`;
    this.lastViewedAt.set(key, nowMs);
    if (this.lastViewedAt.size > 5000) {
      this.sweep(nowMs);
    }
  }

  clear(): void {
    this.lastViewedAt.clear();
  }

  private sweep(nowMs: number): void {
    for (const [key, ts] of this.lastViewedAt) {
      if (nowMs - ts >= HOUR_MS) {
        this.lastViewedAt.delete(key);
      }
    }
  }
}

const defaultViewDeduplicator = new HourlyViewDeduplicator();

const OG_IMAGE_CACHE_MAX_ENTRIES = 100;
const OG_PROFILE_CACHE_TTL_MS = FIFTEEN_MINUTES_MS;
const OG_DEFAULT_CACHE_TTL_MS = HOUR_MS;
const SAFE_OG_CACHE_PARAM_RE = /^[a-zA-Z0-9._:-]{1,32}$/;

type OgCacheEntry = {
  bytes: Buffer;
  expiresAt: number;
};

const ogImageCache = new Map<string, OgCacheEntry>();

function sanitizeOgCacheParam(raw: string | null): string {
  if (!raw) return "";
  return SAFE_OG_CACHE_PARAM_RE.test(raw) ? raw : "";
}

function getCachedOgImage(key: string, nowMs: number): Buffer | null {
  const entry = ogImageCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= nowMs) {
    ogImageCache.delete(key);
    return null;
  }
  // Refresh insertion order for simple LRU eviction.
  ogImageCache.delete(key);
  ogImageCache.set(key, entry);
  return entry.bytes;
}

function setCachedOgImage(key: string, bytes: Buffer, ttlMs: number, nowMs: number): void {
  if (ogImageCache.has(key)) {
    ogImageCache.delete(key);
  }
  while (ogImageCache.size >= OG_IMAGE_CACHE_MAX_ENTRIES) {
    const oldestKey = ogImageCache.keys().next().value;
    if (oldestKey === undefined) break;
    ogImageCache.delete(oldestKey);
  }
  ogImageCache.set(key, { bytes, expiresAt: nowMs + ttlMs });
}

export function resetApiRateLimits(): void {
  defaultRateLimiter.clear();
  defaultViewDeduplicator.clear();
  ogImageCache.clear();
}

function normalizeIpCandidate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return null;

  let candidate = trimmed;
  if (candidate.startsWith("[")) {
    const closeBracket = candidate.indexOf("]");
    if (closeBracket === -1) return null;
    candidate = candidate.slice(1, closeBracket);
  } else {
    const colonIdx = candidate.lastIndexOf(":");
    // Strip IPv4:port without touching IPv6 literals containing multiple colons
    if (colonIdx > 0 && candidate.indexOf(":") === colonIdx) {
      candidate = candidate.slice(0, colonIdx);
    }
  }

  return net.isIP(candidate) !== 0 ? candidate : null;
}

function extractRightmostIp(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const parts = headerValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const last = parts[parts.length - 1];
  if (!last) return null;
  return normalizeIpCandidate(last);
}

/**
 * Extracts the client IP without trusting client-spoofable leftmost XFF entries.
 *
 * When TRUSTED_PROXY_HEADER is configured (e.g. "cf-connecting-ip" on Cloudflare,
 * "x-vercel-forwarded-for" on Vercel, or "x-forwarded-for"), ONLY that header is
 * inspected; for list headers ("x-forwarded-for"), ONLY the last proxy-appended entry
 * is used. When unset, defaults to the last entry of "x-forwarded-for".
 */
export function getClientIp(
  request: Request,
  trustedProxyHeader: string | undefined = process.env["TRUSTED_PROXY_HEADER"],
): string {
  const configured = (trustedProxyHeader ?? "").trim().toLowerCase();
  if (configured) {
    if (!/^[a-z0-9-]+$/.test(configured)) {
      return "127.0.0.1";
    }
    const headerVal = request.headers.get(configured);
    if (configured === "x-forwarded-for") {
      return extractRightmostIp(headerVal) ?? "127.0.0.1";
    }
    return (headerVal ? normalizeIpCandidate(headerVal) : null) ?? "127.0.0.1";
  }

  // Default: trust ONLY the rightmost IP appended by the immediate trusted proxy.
  return extractRightmostIp(request.headers.get("x-forwarded-for")) ?? "127.0.0.1";
}

export function getGeoIp(request: Request, fallback: string): string {
  const parts = (request.headers.get("x-forwarded-for") ?? "").split(",").reverse();
  for (const part of parts) {
    const ip = normalizePublicIp(normalizeIpCandidate(part));
    if (ip) return ip;
  }
  return fallback;
}

function rateLimitedResponse(retryAfterSeconds: number): Response {
  const retryAfter = String(Math.max(1, Math.ceil(retryAfterSeconds)));
  return json(
    {
      error: "Too many requests. Please wait and try again.",
      code: "rate_limited",
    },
    429,
    {
      "retry-after": retryAfter,
    },
  );
}

export type ApiHandlerOptions = {
  sendPasswordResetEmail?: (email: string, continueUrl?: string) => Promise<void>;
  rateLimiter?: SlidingWindowRateLimiter | undefined;
  viewDeduplicator?: HourlyViewDeduplicator | undefined;
  nowMs?: (() => number) | undefined;
  trustedProxyHeader?: string | undefined;
  useLocalStore?: boolean | undefined;
  firestoreFetch?: typeof fetch | undefined;
  verifyFirebaseToken?: ((idToken: string) => Promise<GoogleTokenClaims>) | undefined;
  deleteFirebaseAuthUser?: ((idToken: string) => Promise<boolean>) | undefined;
  resolveIpCountry?: ((ip: string) => Promise<string | null>) | undefined;
  runHelpChat?: ((input: HelpChatInput) => Promise<HelpChatResult>) | undefined;
  streamHelpChat?:
    ((input: HelpChatInput, signal?: AbortSignal) => Promise<AsyncIterable<string>>) | undefined;
  helpChatTimeoutMs?: number | undefined;
  helpChatKeepAliveMs?: number | undefined;
  logHelpChatError?: ((label: string, meta: HelpChatErrorLog) => void) | undefined;
  mediaCache?: MediaByteCache | false | undefined;
  vapidConfig?: VapidConfig | null | undefined;
  maintenanceMode?: boolean | undefined;
  maintenanceRetryAfterSeconds?: number | undefined;
  maintenanceMessage?: string | undefined;
  sendPushBatch?:
    | ((
        subscriptions: readonly StoredPushSubscription[],
        payload: WebPushMessagePayload,
        vapidConfig: VapidConfig,
      ) => Promise<PushBatchResult>)
    | undefined;
};

export const HELP_CHAT_KEEPALIVE_MS = 10_000;

export async function handleApiOrMediaRequest(
  request: Request,
  options: ApiHandlerOptions = {},
): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  if (
    !pathname.startsWith("/media/") &&
    !pathname.startsWith("/api/") &&
    isBlockedPublicPath(pathname)
  ) {
    return new Response("Not found", {
      status: 404,
      headers: { "cache-control": "no-store" },
    });
  }
  const maintenanceActive = options.maintenanceMode ?? isMaintenanceModeEnabled();
  if (pathname === "/api/health" && (request.method === "GET" || request.method === "HEAD")) {
    return new Response(
      request.method === "HEAD"
        ? null
        : JSON.stringify({ ok: true, maintenance: maintenanceActive }),
      {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }
  if (maintenanceActive && (pathname.startsWith("/api/") || pathname.startsWith("/media/"))) {
    return createMaintenanceResponse(request, {
      retryAfterSeconds: options.maintenanceRetryAfterSeconds ?? getMaintenanceRetryAfterSeconds(),
      message: options.maintenanceMessage ?? getMaintenanceMessage(),
    });
  }
  const limiter = options.rateLimiter ?? defaultRateLimiter;
  const viewDeduplicator = options.viewDeduplicator ?? defaultViewDeduplicator;
  const now = options.nowMs ? options.nowMs() : Date.now();
  const clientIp = getClientIp(request, options.trustedProxyHeader);
  const localStoreEnabled =
    process.env["NODE_ENV"] !== "production" && (options.useLocalStore ?? isLocalStoreEnabled());
  const verifyToken = options.verifyFirebaseToken ?? verifyFirebaseIdToken;
  const deleteAuthUser = options.deleteFirebaseAuthUser ?? deleteFirebaseAuthUserServer;

  if (pathname.startsWith("/media/")) {
    try {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return json({ error: "Method not allowed" }, 405);
      }
      // Deterrent only: refuse opening the file as a page and hotlinking from other sites.
      const fetchDest = request.headers.get("sec-fetch-dest");
      const fetchSite = request.headers.get("sec-fetch-site");
      const isDocumentFetch = fetchDest === "document";
      const isThirdPartyHotlink = (() => {
        if (fetchSite !== "cross-site") return false;
        const referer = request.headers.get("referer");
        if (!referer) {
          return fetchDest !== "image" && fetchDest !== "video";
        }
        try {
          const refHost = new URL(referer).host.toLowerCase();
          const forwardedHost = (request.headers.get("x-forwarded-host") ?? "")
            .split(",")[0]
            ?.trim()
            .toLowerCase();
          const requestHost = (forwardedHost || request.headers.get("host") || url.host)
            .trim()
            .toLowerCase();
          return refHost !== requestHost;
        } catch {
          return true;
        }
      })();
      if (isDocumentFetch || isThirdPartyHotlink) {
        return new Response("Forbidden", {
          status: 403,
          headers: { "cache-control": "no-store" },
        });
      }
      const rest = pathname.slice("/media/".length);
      const segments = rest.split("/");
      if (segments.length !== 3 || !segments[0] || !segments[1] || !segments[2]) {
        return new Response("Not found", { status: 404 });
      }
      const [rawBucket, rawUserId, rawFilename] = segments;
      const bucket = decodeURIComponent(rawBucket);
      const userId = decodeURIComponent(rawUserId);
      const decodedFilename = decodeURIComponent(rawFilename);

      if (
        !bucket ||
        !userId ||
        !decodedFilename ||
        bucket.includes("/") ||
        bucket.includes("\\") ||
        userId.includes("/") ||
        userId.includes("\\") ||
        decodedFilename.includes("/") ||
        decodedFilename.includes("\\") ||
        decodedFilename.includes("\0") ||
        decodedFilename.startsWith(".") ||
        decodedFilename.toLowerCase().endsWith(".meta.json")
      ) {
        return new Response("Not found", { status: 404 });
      }

      const objectPath = `${userId}/${decodedFilename}`;
      // File names are random UUIDs and never overwritten, so the path is a stable ETag.
      const etag = `"${encodeURIComponent(`${bucket}/${objectPath}`)}"`;
      const cacheHeaders = {
        etag,
        "cache-control": buildMediaCacheControl(decodedFilename),
        vary: "Sec-Fetch-Dest, Sec-Fetch-Site",
      };
      if (request.headers.get("if-none-match") === etag) {
        return new Response(null, { status: 304, headers: cacheHeaders });
      }
      let file: { bytes: Buffer; contentType: string } | null = null;
      if (localStoreEnabled) {
        file = getStore().readMediaFile(bucket, objectPath);
      } else {
        const fromFirestore = await readMediaFromFirestoreRest(
          bucket,
          objectPath,
          options.firestoreFetch,
          options.mediaCache,
        );
        if (fromFirestore) {
          const detected = detectMediaContentType(fromFirestore.bytes);
          const declared = normalizeDeclaredMediaType(fromFirestore.contentType);
          if (
            detected &&
            isMediaTypeAllowedForBucket(bucket, detected) &&
            (declared === "" || declared === "application/octet-stream" || declared === detected)
          ) {
            file = { bytes: fromFirestore.bytes, contentType: detected };
          }
        }
      }
      if (!file) return new Response("Not found", { status: 404 });

      const responseHeaders: Record<string, string> = {
        "content-type": file.contentType,
        ...cacheHeaders,
        "accept-ranges": "bytes",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
        ...(file.contentType.startsWith("image/") ? { "content-disposition": "inline" } : {}),
      };

      const parsedRange = parseByteRangeHeader(request.headers.get("range"), file.bytes.byteLength);
      if (parsedRange?.kind === "unsatisfiable") {
        return new Response(null, {
          status: 416,
          headers: {
            ...responseHeaders,
            "content-range": `bytes */${file.bytes.byteLength}`,
          },
        });
      }

      if (parsedRange?.kind === "partial") {
        const slice = file.bytes.subarray(parsedRange.start, parsedRange.end + 1);
        return new Response(request.method === "HEAD" ? null : new Uint8Array(slice), {
          status: 206,
          headers: {
            ...responseHeaders,
            "content-length": String(slice.byteLength),
            "content-range": `bytes ${parsedRange.start}-${parsedRange.end}/${file.bytes.byteLength}`,
          },
        });
      }

      return new Response(request.method === "HEAD" ? null : new Uint8Array(file.bytes), {
        status: 200,
        headers: {
          ...responseHeaders,
          "content-length": String(file.bytes.byteLength),
        },
      });
    } catch (error) {
      if (error instanceof URIError) {
        return json({ error: "Invalid media path encoding", code: "bad_request" }, 400);
      }
      if (error instanceof StoreError) {
        return json({ error: error.message, code: error.code }, error.status);
      }
      console.error("[Media error]", error);
      return json({ error: "Internal server error" }, 500);
    }
  }

  if (!pathname.startsWith("/api/")) {
    return null;
  }

  try {
    const ogMatch = /^\/api\/og\/([^/]+)$/.exec(pathname);
    if (ogMatch) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return json({ error: "Method not allowed" }, 405);
      }
      const ogCheck = limiter.consume(`og:${clientIp}`, 60, MINUTE_MS, now);
      if (!ogCheck.allowed) {
        return rateLimitedResponse(ogCheck.retryAfterSeconds);
      }

      const rawSlug = decodeURIComponent(ogMatch[1] ?? "");
      const format = resolveOgImageFormat(rawSlug);
      const cleanUsername = normalizeOgUsername(rawSlug);
      const configuredAppUrl = process.env["APP_URL"]?.trim();
      const publicOrigin = resolvePublicAppOrigin(
        configuredAppUrl || getExpectedOrigin(request, url),
        process.env["VITE_PUBLIC_APP_URL"]?.trim() || undefined,
      );
      let hostLabel = "tinki-my.ai.studio";
      try {
        hostLabel = new URL(publicOrigin).host;
      } catch {
        hostLabel = "tinki-my.ai.studio";
      }

      const contentType = format === "jpeg" ? "image/jpeg" : "image/png";
      const sendImage = (bytes: Buffer, cacheControl: string) =>
        new Response(request.method === "HEAD" ? null : new Uint8Array(bytes), {
          status: 200,
          headers: {
            "content-type": contentType,
            "content-length": String(bytes.byteLength),
            "cache-control": cacheControl,
            "x-content-type-options": "nosniff",
            "content-disposition": "inline",
          },
        });

      const safeV = sanitizeOgCacheParam(url.searchParams.get("v"));
      const safeR = sanitizeOgCacheParam(url.searchParams.get("r"));
      const isDefaultSlug =
        !cleanUsername || cleanUsername === "tinki" || cleanUsername === "default";
      const ogCacheKey = isDefaultSlug
        ? `default:${format}:${hostLabel}`
        : `${cleanUsername}:${format}:${hostLabel}:${safeV}:${safeR}`;
      const ogCacheControl = isDefaultSlug
        ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800"
        : "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";

      let prefetchedProfile: Awaited<ReturnType<typeof getProfileByUsernameRest>> = null;
      if (!isDefaultSlug && !localStoreEnabled) {
        prefetchedProfile = await getProfileByUsernameRest(cleanUsername, options.firestoreFetch);
        if (prefetchedProfile) {
          const status = await fetchPublicPageStatusRest(
            prefetchedProfile.id,
            options.firestoreFetch,
          );
          if (isPublicPageCurrentlyDisabled(status, now)) {
            const img = await renderOgDefaultCardImage(hostLabel, format);
            return sendImage(img, "no-store");
          }
        }
      }

      const cachedBytes = getCachedOgImage(ogCacheKey, now);
      if (cachedBytes) {
        return sendImage(cachedBytes, ogCacheControl);
      }

      if (isDefaultSlug) {
        const img = await renderOgDefaultCardImage(hostLabel, format);
        setCachedOgImage(ogCacheKey, img, OG_DEFAULT_CACHE_TTL_MS, now);
        return sendImage(img, ogCacheControl);
      }

      let profile: Record<string, unknown> | null = null;
      let avatarBytes: Buffer | null = null;
      let coverBytes: Buffer | null = null;
      let pageBackgroundBytes: Buffer | null = null;
      let pageBackgroundPresetPath: string | null = null;
      let verifiedBadgeColor: string | null = null;
      let socialPlatforms: string[] = [];

      const buildOrderedSocials = (
        record: Record<string, unknown>,
        settings: Array<{ platform: string; enabled?: boolean; position?: number }>,
      ): string[] => resolveOgActiveSocialPlatforms(record, settings);

      const resolveBgPreset = (record: Record<string, unknown>): string | null => {
        if (!record["page_background_use_image"]) return null;
        if (record["page_background_media_type"] === "video") return null;
        const val =
          typeof record["page_background_image_url"] === "string"
            ? record["page_background_image_url"].trim()
            : "";
        return val.startsWith("/presets/") ? val : null;
      };

      const resolveBgStoragePath = (record: Record<string, unknown>): string | null => {
        if (!record["page_background_use_image"]) return null;
        if (record["page_background_media_type"] === "video") return null;
        const val =
          typeof record["page_background_image_url"] === "string"
            ? record["page_background_image_url"].trim()
            : "";
        return isBackgroundStoragePath(val) ? val : null;
      };

      if (localStoreEnabled) {
        const store = getStore();
        const found = store.getProfileByUsername(cleanUsername);
        if (found) {
          const rec = found as unknown as Record<string, unknown>;
          profile = rec;
          if (found.avatar_path) {
            avatarBytes = store.readMediaFile("avatars", found.avatar_path)?.bytes ?? null;
          }
          if (typeof rec["cover_photo_path"] === "string" && rec["cover_photo_path"]) {
            coverBytes = store.readMediaFile("covers", rec["cover_photo_path"])?.bytes ?? null;
          }
          const bgPath = resolveBgStoragePath(rec);
          if (bgPath) {
            pageBackgroundBytes = store.readMediaFile("backgrounds", bgPath)?.bytes ?? null;
          } else {
            pageBackgroundPresetPath = resolveBgPreset(rec);
          }
          const settings = store.listSocialLinkSettings(found.id);
          socialPlatforms = buildOrderedSocials(rec, settings);
        }
      } else {
        const found =
          prefetchedProfile ??
          (await getProfileByUsernameRest(cleanUsername, options.firestoreFetch));
        if (found) {
          const rec = found as unknown as Record<string, unknown>;
          profile = rec;
          const bgPath = resolveBgStoragePath(rec);
          if (!bgPath) {
            pageBackgroundPresetPath = resolveBgPreset(rec);
          }
          const coverPath =
            typeof rec["cover_photo_path"] === "string" ? rec["cover_photo_path"] : null;

          const [avatarResult, coverResult, bgResult, badgeResult, settingsResult] =
            await Promise.allSettled([
              found.avatar_path
                ? readMediaFromFirestoreRest(
                    "avatars",
                    found.avatar_path,
                    options.firestoreFetch,
                    options.mediaCache,
                  )
                : Promise.resolve(null),
              coverPath
                ? readMediaFromFirestoreRest(
                    "covers",
                    coverPath,
                    options.firestoreFetch,
                    options.mediaCache,
                  )
                : Promise.resolve(null),
              bgPath
                ? readMediaFromFirestoreRest(
                    "backgrounds",
                    bgPath,
                    options.firestoreFetch,
                    options.mediaCache,
                  )
                : Promise.resolve(null),
              found.verified
                ? fetchVerifiedBadgeColorRest(found.id, options.firestoreFetch)
                : Promise.resolve(null),
              listSocialLinkSettingsRest(found.id, options.firestoreFetch),
            ]);
          if (avatarResult.status === "fulfilled" && avatarResult.value) {
            avatarBytes = avatarResult.value.bytes;
          }
          if (coverResult.status === "fulfilled" && coverResult.value) {
            coverBytes = coverResult.value.bytes;
          }
          if (bgResult.status === "fulfilled" && bgResult.value) {
            pageBackgroundBytes = bgResult.value.bytes;
          }
          if (badgeResult.status === "fulfilled") {
            verifiedBadgeColor = badgeResult.value;
          }
          socialPlatforms = buildOrderedSocials(
            rec,
            settingsResult.status === "fulfilled" ? settingsResult.value : [],
          );
        }
      }

      if (!profile) {
        const img = await renderOgDefaultCardImage(hostLabel, format);
        return sendImage(img, "public, max-age=120, s-maxage=300");
      }

      const str = (key: string): string | null =>
        typeof profile?.[key] === "string" ? (profile[key] as string) : null;
      const num = (key: string): number | null => {
        const v = profile?.[key];
        const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : Number.NaN;
        return Number.isFinite(n) ? n : null;
      };

      const img = await renderOgCardImage(
        {
          username: str("username") ?? cleanUsername,
          displayName: str("display_name"),
          bio: str("bio"),
          verified: Boolean(profile["verified"]),
          verifiedBadgeColor,
          cardBackgroundType: str("card_background_type"),
          cardBackgroundColor: str("card_background_color"),
          cardGradientColor: str("card_gradient_color"),
          cardGradientAngle: num("card_gradient_angle"),
          pageBackgroundType: str("page_background_type"),
          pageBackgroundColor: str("page_background_color"),
          pageGradientColor: str("page_gradient_color"),
          pageGradientAngle: num("page_gradient_angle"),
          nameFontFamily: str("name_font_family"),
          nameFontWeight: num("name_font_weight"),
          nameFontStyle: str("name_font_style"),
          nameColor: str("name_color"),
          bioFontFamily: str("bio_font_family"),
          bioFontWeight: num("bio_font_weight"),
          bioFontStyle: str("bio_font_style"),
          bioColor: str("bio_color"),
          socialIconColor: str("social_icon_color"),
          socialIconBgColor: str("social_icon_bg_color"),
          coverPhotoX: num("cover_photo_x"),
          coverPhotoY: num("cover_photo_y"),
          socialPlatforms,
          socialCount: socialPlatforms.length,
          hostLabel,
        },
        {
          avatarBytes,
          coverBytes,
          pageBackgroundBytes,
          pageBackgroundPresetPath,
          pageBackgroundImageMode: str("page_background_image_mode"),
        },
        format,
      );
      setCachedOgImage(ogCacheKey, img, OG_PROFILE_CACHE_TTL_MS, now);
      return sendImage(img, ogCacheControl);
    }

    if (pathname.startsWith("/api/firebase-proxy/")) {
      const proxyCheck = limiter.consume(`firebase-proxy:${clientIp}`, 30, MINUTE_MS, now);
      if (!proxyCheck.allowed) {
        return rateLimitedResponse(proxyCheck.retryAfterSeconds);
      }
      return await handleFirebaseProxyRequest(request);
    }

    const method = request.method.toUpperCase();

    if (method === "POST" || method === "PATCH" || method === "PUT" || method === "DELETE") {
      const originHeader = request.headers.get("origin");
      if (originHeader !== null) {
        let normalizedOrigin: string | null = null;
        try {
          const parsedOrigin = new URL(originHeader);
          if (parsedOrigin.origin !== "null") {
            normalizedOrigin = parsedOrigin.origin.toLowerCase();
          }
        } catch {
          normalizedOrigin = null;
        }
        const expectedOrigin = getExpectedOrigin(request, url);
        if (!normalizedOrigin || normalizedOrigin !== expectedOrigin) {
          return json(
            { error: "Cross-origin request rejected", code: "csrf_origin_mismatch" },
            403,
          );
        }
      }

      const isMediaUpload = method === "POST" && /^\/api\/storage\/[^/]+\/upload$/.test(pathname);
      const contentType = normalizeDeclaredMediaType(request.headers.get("content-type") ?? "");
      if (isMediaUpload) {
        if (
          !contentType ||
          contentType === "text/plain" ||
          contentType === "application/x-www-form-urlencoded" ||
          contentType === "multipart/form-data"
        ) {
          return json(
            { error: "Unsupported Content-Type for media upload", code: "unsupported_media_type" },
            415,
          );
        }
      } else if (contentType !== "application/json") {
        return json(
          { error: "Content-Type must be application/json", code: "unsupported_media_type" },
          415,
        );
      }
    }

    if (pathname === "/api/events" && method === "POST") {
      const eventsLimit = limiter.consume(`events:${clientIp}`, 60, MINUTE_MS, now);
      if (!eventsLimit.allowed) {
        return rateLimitedResponse(eventsLimit.retryAfterSeconds);
      }

      const rawBody = await readJson<unknown>(request);
      const parsed = profileEventBodySchema.safeParse(rawBody);
      if (!parsed.success) {
        return json({ error: firstError(parsed.error), code: "invalid_event" }, 400);
      }

      const data = parsed.data;
      // Country is derived server-side from trusted platform geo headers, with a cached
      // public-IP lookup fallback when no proxy geo header is present; client-supplied
      // country is always ignored.
      // Cloud Run does not set or strip geo headers, so a client could forge them.
      const headerCountry = process.env["K_SERVICE"]
        ? null
        : extractCountryFromHeaders(request.headers);
      const resolveCountry = options.resolveIpCountry ?? resolveCountryFromIp;
      const derivedCountry =
        headerCountry ??
        (data.event_type === "profile_view"
          ? await resolveCountry(getGeoIp(request, clientIp))
          : null);

      if (localStoreEnabled) {
        const store = getStore();
        const token = extractToken(request);
        const actor = token ? store.verifySessionToken(token) : null;
        const result = store.recordEvent(
          actor?.id ?? null,
          {
            profile_id: data.profile_id,
            event_type: data.event_type,
            platform: data.platform ?? null,
            custom_link_id: data.custom_link_id ?? null,
            visitor_id: data.visitor_id ?? null,
            country: derivedCountry,
          },
          now,
        );
        const response = json(
          { ok: true, deduplicated: result.deduplicated },
          result.deduplicated ? 200 : 201,
        );
        if (actor) {
          const renewed = store.refreshSessionForUser(actor.id);
          if (renewed) {
            response.headers.set(
              "set-cookie",
              sessionCookieHeader(request, renewed.access_token, SESSION_COOKIE_MAX_AGE),
            );
          }
        }
        return response;
      }

      const profile = await getProfileByIdRest(data.profile_id, options.firestoreFetch);
      if (!profile) {
        return json({ error: "Target profile not found", code: "profile_not_found" }, 404);
      }

      if (data.event_type === "custom_link_click" && data.custom_link_id) {
        const link = await fetchCustomLinkByIdRest(
          data.profile_id,
          data.custom_link_id,
          options.firestoreFetch,
        );
        if (!link || link.profile_id !== data.profile_id) {
          return json(
            {
              error: "custom_link_id does not belong to the target profile",
              code: "invalid_custom_link",
            },
            400,
          );
        }
      }

      if (data.event_type === "profile_view" && data.visitor_id) {
        if (viewDeduplicator.hasRecentView(data.profile_id, data.visitor_id, now)) {
          return json({ ok: true, deduplicated: true }, 200);
        }
      }

      const hourBucket = Math.floor(now / HOUR_MS);
      const eventId =
        data.event_type === "profile_view" && data.visitor_id
          ? `pv_${crypto
              .createHash("sha256")
              .update(`${data.profile_id}:${data.visitor_id}:${hourBucket}`)
              .digest("hex")
              .slice(0, 40)}`
          : crypto.randomUUID();

      const writeRes = await createProfileEventRest(
        {
          eventId,
          profile_id: data.profile_id,
          event_type: data.event_type,
          platform: data.platform ?? null,
          custom_link_id: data.custom_link_id ?? null,
          visitor_id: data.visitor_id ?? null,
          country: derivedCountry,
        },
        options.firestoreFetch,
      );

      if (data.event_type === "profile_view" && data.visitor_id) {
        viewDeduplicator.recordView(data.profile_id, data.visitor_id, now);
      }

      if (!writeRes.created) {
        return json({ ok: true, deduplicated: true }, 200);
      }
      return json({ ok: true, deduplicated: false }, 201);
    }

    if (pathname === "/api/auth/forgot-password" && method === "POST") {
      const limitCheck = limiter.consume(`auth:${pathname}:${clientIp}`, 5, HOUR_MS, now);
      if (!limitCheck.allowed) {
        return rateLimitedResponse(limitCheck.retryAfterSeconds);
      }
      const startedAt = Date.now();
      const body = await readJson<{ email?: string }>(request);
      const cleanEmail = (body.email ?? "").trim().toLowerCase();
      if (localStoreEnabled) {
        getStore().createPasswordReset(cleanEmail);
      }

      const clientDispatched = request.headers.get("x-reset-email-dispatched") === "client";
      const sendResetEmail =
        options.sendPasswordResetEmail ??
        (!clientDispatched && process.env["NODE_ENV"] !== "test"
          ? sendFirebasePasswordResetEmailServer
          : undefined);

      if (sendResetEmail && cleanEmail) {
        const origin = url.origin && url.origin !== "null" ? url.origin : undefined;
        const continueUrl = origin ? `${origin}/reset-password` : undefined;
        try {
          await sendResetEmail(cleanEmail, continueUrl);
        } catch {
          /* ignore email delivery failures so existence/timing stay uniform */
        }
      }

      const elapsedMs = Date.now() - startedAt;
      const minResponseMs = 120;
      if (elapsedMs < minResponseMs) {
        await new Promise((resolve) => setTimeout(resolve, minResponseMs - elapsedMs));
      }

      return json({ ok: true });
    }

    if (pathname === "/api/help-chat" && method === "POST") {
      let actorId: string | null = null;
      let code: string | null = null;
      const authHeader = request.headers.get("authorization");
      const bearerToken =
        authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

      if (localStoreEnabled) {
        const cookieToken = extractToken(request);
        if (cookieToken) {
          actorId = getStore().verifySessionToken(cookieToken)?.id ?? null;
        }
        if (!actorId && bearerToken) {
          try {
            const claims = await verifyToken(bearerToken);
            actorId = claims.uid;
          } catch (error) {
            const errCode = (error as { code?: unknown } | null)?.code;
            code = typeof errCode === "string" ? errCode : null;
            actorId = null;
          }
        }
      } else if (bearerToken) {
        try {
          const claims = await verifyToken(bearerToken);
          actorId = claims.uid;
        } catch (error) {
          const errCode = (error as { code?: unknown } | null)?.code;
          code = typeof errCode === "string" ? errCode : null;
          actorId = null;
        }
      }

      if (!actorId) {
        return json({ error: "Please sign in to use the help chat.", code: "unauthorized" }, 401);
      }

      const dailyKey = `help-chat-daily:${actorId}`;
      const dailyLimit = limiter.consume(dailyKey, 50, DAY_MS, now);
      if (!dailyLimit.allowed) {
        return json(
          {
            error:
              "You've reached your daily limit of 50 help chat messages. Please try again tomorrow.",
            code: "daily_limit_reached",
          },
          429,
          {
            "retry-after": String(Math.max(1, Math.ceil(dailyLimit.retryAfterSeconds))),
          },
        );
      }
      let dailyRefunded = false;
      const refundDaily = () => {
        if (!dailyRefunded) {
          dailyRefunded = true;
          limiter.refund(dailyKey, now);
        }
      };
      const elapsedMs = () => (options.nowMs ? options.nowMs() : Date.now()) - now;

      const userLimit = limiter.consume(`help-chat:${actorId}`, 20, MINUTE_MS, now);
      if (!userLimit.allowed) {
        refundDaily();
        return rateLimitedResponse(userLimit.retryAfterSeconds);
      }
      const ipLimit = limiter.consume(`help-chat-ip:${clientIp}`, 40, MINUTE_MS, now);
      if (!ipLimit.allowed) {
        refundDaily();
        return rateLimitedResponse(ipLimit.retryAfterSeconds);
      }

      const rawBody = await readJson<unknown>(request);
      const parsed = helpChatBodySchema.safeParse(rawBody);
      if (!parsed.success) {
        refundDaily();
        return json({ error: firstError(parsed.error), code: "invalid_help_chat" }, 400);
      }

      const streamAbort = new AbortController();
      const onRequestAbort = () => streamAbort.abort();
      if (request.signal.aborted) {
        streamAbort.abort();
      } else {
        request.signal.addEventListener("abort", onRequestAbort, { once: true });
      }

      let chunks: AsyncIterable<string>;
      try {
        if (options.streamHelpChat) {
          chunks = await options.streamHelpChat(parsed.data, streamAbort.signal);
        } else if (options.runHelpChat) {
          const result = await options.runHelpChat(parsed.data);
          chunks = (async function* () {
            yield result.reply;
          })();
        } else {
          chunks = await defaultStreamHelpChat(parsed.data, {
            signal: streamAbort.signal,
            timeoutMs: options.helpChatTimeoutMs,
            nowMs: options.nowMs,
          });
        }
      } catch (error) {
        request.signal.removeEventListener("abort", onRequestAbort);
        refundDaily();
        const mapped = mapGeminiError(error);
        logHelpChatError(error, elapsedMs(), options.logHelpChatError);
        return json({ error: mapped.message, code: mapped.code }, mapped.status);
      }

      const keepAliveMs = options.helpChatKeepAliveMs ?? HELP_CHAT_KEEPALIVE_MS;
      const encoder = new TextEncoder();
      let cancelled = false;
      let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
      const stopKeepAlive = () => {
        if (keepAliveTimer !== null) {
          clearInterval(keepAliveTimer);
          keepAliveTimer = null;
        }
      };

      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          const safeEnqueue = (chunk: string) => {
            if (cancelled || streamAbort.signal.aborted) return;
            controller.enqueue(encoder.encode(chunk));
          };
          let emittedText = false;
          safeEnqueue(": ping\n\n");
          if (keepAliveMs > 0) {
            keepAliveTimer = setInterval(() => {
              safeEnqueue(": ping\n\n");
            }, keepAliveMs);
          }
          try {
            for await (const text of chunks) {
              if (cancelled || streamAbort.signal.aborted) break;
              if (text) {
                emittedText = true;
                safeEnqueue(formatSseEvent("delta", { text }));
              }
            }
            if (!cancelled && !streamAbort.signal.aborted) {
              if (!emittedText) {
                const emptyError = new StoreError(
                  "The help assistant returned an empty reply. Please try again.",
                  502,
                  "gemini_empty_reply",
                );
                refundDaily();
                logHelpChatError(emptyError, elapsedMs(), options.logHelpChatError);
                safeEnqueue(
                  formatSseEvent("error", {
                    error: emptyError.message,
                    code: emptyError.code,
                  }),
                );
              } else {
                safeEnqueue(formatSseEvent("done", {}));
              }
            }
          } catch (error) {
            if (!cancelled && !streamAbort.signal.aborted) {
              refundDaily();
              const mapped = mapGeminiError(error);
              logHelpChatError(error, elapsedMs(), options.logHelpChatError);
              safeEnqueue(formatSseEvent("error", { error: mapped.message, code: mapped.code }));
            }
          } finally {
            stopKeepAlive();
            request.signal.removeEventListener("abort", onRequestAbort);
            if (!cancelled) {
              cancelled = true;
              try {
                controller.close();
              } catch {
                /* stream already closed */
              }
            }
          }
        },
        cancel() {
          cancelled = true;
          stopKeepAlive();
          streamAbort.abort();
          request.signal.removeEventListener("abort", onRequestAbort);
        },
      });

      return new Response(body, {
        status: 200,
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          "x-accel-buffering": "no",
        },
      });
    }

    if (pathname === "/api/push/config" && method === "GET") {
      const vapid = options.vapidConfig !== undefined ? options.vapidConfig : getVapidConfig();
      return json({
        configured: Boolean(vapid),
        publicKey: vapid ? vapid.publicKey : null,
      });
    }

    if (pathname === "/api/push/subscription" && (method === "POST" || method === "DELETE")) {
      const authHeader = request.headers.get("authorization");
      const bearerToken =
        authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!bearerToken) {
        return json({ error: "Authentication required", code: "unauthorized" }, 401);
      }

      const claims = await verifyToken(bearerToken);
      const subLimit = limiter.consume(`push-sub:${claims.uid}`, 20, MINUTE_MS, now);
      if (!subLimit.allowed) {
        return rateLimitedResponse(subLimit.retryAfterSeconds);
      }

      const rawBody = await readJson<unknown>(request);

      if (method === "POST") {
        const parsed = pushSubscriptionBodySchema.safeParse(rawBody);
        if (!parsed.success) {
          return json({ error: firstError(parsed.error), code: "invalid_subscription" }, 400);
        }
        const docId = computePushSubscriptionDocId(claims.uid, parsed.data.endpoint);
        await upsertPushSubscriptionRest(
          docId,
          claims.uid,
          parsed.data,
          bearerToken,
          options.firestoreFetch,
        );
        return json({ ok: true, id: docId }, 201);
      }

      const parsed = pushUnsubscribeBodySchema.safeParse(rawBody);
      if (!parsed.success) {
        return json({ error: firstError(parsed.error), code: "invalid_subscription" }, 400);
      }
      const docId = computePushSubscriptionDocId(claims.uid, parsed.data.endpoint);
      await deletePushSubscriptionRest(docId, bearerToken, options.firestoreFetch);
      return json({ ok: true }, 200);
    }

    if (pathname === "/api/push/send" && method === "POST") {
      const authHeader = request.headers.get("authorization");
      const bearerToken =
        authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!bearerToken) {
        return json({ error: "Authentication required", code: "unauthorized" }, 401);
      }

      const claims = await verifyToken(bearerToken);
      if (!isAdminUid(claims.uid)) {
        return json(
          { error: "Only the administrator can send push notifications", code: "forbidden" },
          403,
        );
      }

      const sendLimit = limiter.consume(`push-send:${claims.uid}`, 30, MINUTE_MS, now);
      if (!sendLimit.allowed) {
        return rateLimitedResponse(sendLimit.retryAfterSeconds);
      }

      const rawBody = await readJson<unknown>(request);
      const parsed = pushSendBodySchema.safeParse(rawBody);
      if (!parsed.success) {
        return json({ error: firstError(parsed.error), code: "invalid_push_request" }, 400);
      }

      const vapid = options.vapidConfig !== undefined ? options.vapidConfig : getVapidConfig();
      if (!vapid) {
        return json(
          {
            error: "Push notifications are not configured on the server yet",
            code: "push_not_configured",
          },
          503,
        );
      }

      const { type, id } = parsed.data;
      let payload: WebPushMessagePayload | null = null;
      let recipientUserId: string | undefined;

      if (type === "announcement") {
        const doc = await fetchNotificationDocRest(id, bearerToken, options.firestoreFetch);
        if (!doc) {
          return json({ error: "Announcement not found", code: "not_found" }, 404);
        }
        payload = buildAnnouncementPushPayload(id, doc);
        if (!payload) {
          return json(
            { error: "Announcement is inactive or incomplete", code: "invalid_target" },
            400,
          );
        }
      } else {
        const doc = await fetchFeedbackReplyDocRest(id, bearerToken, options.firestoreFetch);
        if (!doc) {
          return json({ error: "Feedback reply not found", code: "not_found" }, 404);
        }
        const recId = typeof doc["recipient_id"] === "string" ? doc["recipient_id"].trim() : "";
        if (!/^[a-zA-Z0-9_-]{1,128}$/.test(recId)) {
          return json(
            { error: "Feedback reply recipient is invalid", code: "invalid_target" },
            400,
          );
        }
        recipientUserId = recId;
        // Never include reply message content or excerpts in OS push notifications.
        payload = buildFeedbackReplyPushPayload(id);
      }

      const subscriptions = await listPushSubscriptionsRest(bearerToken, {
        ...(recipientUserId ? { userId: recipientUserId } : {}),
        fetchImpl: options.firestoreFetch,
      });

      if (subscriptions.length === 0) {
        return json({ ok: true, total: 0, sent: 0, removed: 0, failed: 0 });
      }

      const sendBatch =
        options.sendPushBatch ?? ((subs, msg, cfg) => sendPushNotificationBatch(subs, msg, cfg));
      const result = await sendBatch(subscriptions, payload, vapid);

      let removed = 0;
      if (result.deadSubscriptionIds.length > 0) {
        await deletePushSubscriptionsByIdsRest(
          result.deadSubscriptionIds,
          bearerToken,
          options.firestoreFetch,
        );
        removed = result.deadSubscriptionIds.length;
      }

      return json({
        ok: true,
        total: result.total,
        sent: result.sent,
        removed,
        failed: result.failed,
      });
    }

    // --- Single-source-of-truth Firestore mode (default & production) ---
    if (!localStoreEnabled) {
      if (pathname === "/api/auth/session" && method === "GET") {
        return json({ session: null });
      }

      if (pathname === "/api/auth/google" && method === "POST") {
        const body = await readJson<{ idToken?: string }>(request);
        const claims = await verifyToken(body.idToken ?? "");
        const provider =
          claims.signInProvider === "password"
            ? "email"
            : claims.signInProvider === "apple.com"
              ? "apple"
              : "google";
        const session = {
          expires_at: Math.floor(now / 1000) + SESSION_COOKIE_MAX_AGE,
          user: {
            id: claims.uid,
            email: (claims.email ?? "").trim().toLowerCase(),
            user_metadata: {},
            identities: [{ provider }],
          },
        };
        return json({ session, user: session.user }, 200);
      }

      if (pathname === "/api/auth/logout" && method === "POST") {
        return json({ ok: true }, 200, { "set-cookie": sessionCookieHeader(request, "", 0) });
      }

      if (pathname === "/api/auth/account" && method === "DELETE") {
        const body = await readJson<{ username?: string; password?: string; idToken?: string }>(
          request,
        );
        if (!body.idToken) {
          return json(
            { error: "Authentication required to delete account", code: "unauthorized" },
            401,
          );
        }
        const claims = await verifyToken(body.idToken);
        if (claims.signInProvider !== "password") {
          assertRecentGoogleAuth(claims, Math.floor(now / 1000));
        }
        await deleteUserDataFromFirestoreRest(claims.uid, body.idToken, {
          expectedUsername: body.username ?? "",
          fetchImpl: options.firestoreFetch,
        });
        await deleteAuthUser(body.idToken).catch(() => false);
        return json({ success: true }, 200, { "set-cookie": sessionCookieHeader(request, "", 0) });
      }

      if (pathname === "/api/usernames/available" && method === "GET") {
        const username = url.searchParams.get("username") ?? "";
        const parsed = usernameSchema.safeParse(username);
        if (!parsed.success) return json({ available: false });
        const fsClaim = await getUsernameClaimRest(parsed.data, options.firestoreFetch);
        return json({ available: !fsClaim });
      }

      if (pathname.startsWith("/api/profiles/by-username/") && method === "GET") {
        const username = decodeURIComponent(pathname.slice("/api/profiles/by-username/".length));
        const fsProfile = await getProfileByUsernameRest(username, options.firestoreFetch);
        return json({ profile: fsProfile });
      }

      const firestoreCustomLinksMatch = pathname.match(/^\/api\/profiles\/([^/]+)\/custom-links$/);
      if (firestoreCustomLinksMatch && method === "GET") {
        const profileId = decodeURIComponent(firestoreCustomLinksMatch[1] ?? "");
        const enabledOnly = url.searchParams.get("enabledOnly") === "true";
        const fsLinks = await listCustomLinksRest(profileId, enabledOnly, options.firestoreFetch);
        return json({ links: fsLinks });
      }

      const firestoreSocialSettingsMatch = pathname.match(
        /^\/api\/profiles\/([^/]+)\/social-settings$/,
      );
      if (firestoreSocialSettingsMatch && method === "GET") {
        const profileId = decodeURIComponent(firestoreSocialSettingsMatch[1] ?? "");
        const fsSettings = await listSocialLinkSettingsRest(profileId, options.firestoreFetch);
        return json({ settings: fsSettings });
      }

      return json(
        {
          error:
            "Local fallback store is disabled. Set ENABLE_LOCAL_STORE=true in development or tests.",
          code: "local_store_disabled",
        },
        503,
      );
    }

    const store = getStore();
    let authenticatedUser: PublicAuthUser | null = null;

    const getAuthenticatedUser = (req: Request): PublicAuthUser | null => {
      if (authenticatedUser) return authenticatedUser;
      const token = extractToken(req);
      if (!token) return null;
      const verified = store.verifySessionToken(token);
      if (verified) authenticatedUser = verified;
      return verified;
    };

    const requireUser = (req: Request): PublicAuthUser => {
      const user = getAuthenticatedUser(req);
      if (!user) throw new StoreError("Unauthorized", 401, "unauthorized");
      return user;
    };

    const withSlidingSession = (res: Response): Response => {
      if (
        authenticatedUser &&
        res.status >= 200 &&
        res.status < 400 &&
        !res.headers.has("set-cookie")
      ) {
        const renewed = store.refreshSessionForUser(authenticatedUser.id);
        if (renewed) {
          res.headers.set(
            "set-cookie",
            sessionCookieHeader(request, renewed.access_token, SESSION_COOKIE_MAX_AGE),
          );
        }
      }
      return res;
    };

    // --- Auth routes ---
    if (pathname === "/api/auth/session" && method === "GET") {
      const user = getAuthenticatedUser(request);
      if (!user) return json({ session: null }, 200, { "x-local-store": "1" });
      const renewed = store.refreshSessionForUser(user.id);
      if (!renewed) return json({ session: null }, 200, { "x-local-store": "1" });
      return json({ session: toClientSession(renewed) }, 200, {
        "x-local-store": "1",
        "set-cookie": sessionCookieHeader(request, renewed.access_token, SESSION_COOKIE_MAX_AGE),
      });
    }

    if (pathname === "/api/auth/check-signup" && method === "POST") {
      const limitCheck = limiter.consume(`auth:${pathname}:${clientIp}`, 5, HOUR_MS, now);
      if (!limitCheck.allowed) {
        return rateLimitedResponse(limitCheck.retryAfterSeconds);
      }
      const body = await readJson<{ email?: string; username?: string }>(request);
      store.validatePendingSignupCandidate({
        email: body.email ?? "",
        username: body.username ?? "",
      });
      return json({ ok: true });
    }

    if (pathname === "/api/auth/register-pending" && method === "POST") {
      const limitCheck = limiter.consume(`auth:${pathname}:${clientIp}`, 5, HOUR_MS, now);
      if (!limitCheck.allowed) {
        return rateLimitedResponse(limitCheck.retryAfterSeconds);
      }
      const body = await readJson<{ email?: string; password?: string; username?: string }>(
        request,
      );
      const pending = await store.createPendingSignup({
        email: body.email ?? "",
        password: body.password ?? "",
        username: body.username ?? "",
      });
      return json({ pending }, 201);
    }

    if (pathname === "/api/auth/confirm-email" && method === "POST") {
      const body = await readJson<{ idToken?: string; username?: string }>(request);
      const claims = await verifyFirebaseIdToken(body.idToken ?? "");
      const session = store.completeVerifiedEmailSignup(claims, body.username);
      return json({ session: toClientSession(session), user: session.user }, 200, {
        "set-cookie": sessionCookieHeader(request, session.access_token, SESSION_COOKIE_MAX_AGE),
      });
    }

    if (pathname === "/api/auth/login" && method === "POST") {
      const body = await readJson<{ email?: string; password?: string }>(request);
      const email = body.email ?? "";
      const password = body.password ?? "";
      const cleanLoginEmail = email.trim().toLowerCase();
      const loginLimit = limiter.consume(
        `login:${clientIp}:${cleanLoginEmail}`,
        5,
        FIFTEEN_MINUTES_MS,
        now,
      );
      if (!loginLimit.allowed) {
        return rateLimitedResponse(loginLimit.retryAfterSeconds);
      }
      try {
        const session = await store.login({ email, password });
        return json({ session: toClientSession(session), user: session.user }, 200, {
          "set-cookie": sessionCookieHeader(request, session.access_token, SESSION_COOKIE_MAX_AGE),
        });
      } catch (err) {
        const pending = await store.getPendingSignupCredentialsMatch(email, password);
        if (password && (pending || process.env["NODE_ENV"] !== "test")) {
          const fbAuth = await signInFirebaseEmailPasswordServer(email, password);
          if (fbAuth?.idToken) {
            try {
              const claims = await verifyFirebaseIdToken(fbAuth.idToken);
              const session = pending
                ? store.completeVerifiedEmailSignup(claims)
                : await store.syncFirebasePasswordLogin(claims, password);
              return json({ session: toClientSession(session), user: session.user }, 200, {
                "set-cookie": sessionCookieHeader(
                  request,
                  session.access_token,
                  SESSION_COOKIE_MAX_AGE,
                ),
              });
            } catch (verifyErr) {
              if (verifyErr instanceof StoreError && verifyErr.code === "unverified_email") {
                throw new StoreError(
                  "Please confirm your email address first. Check your inbox for the confirmation link",
                  403,
                  "email_not_verified",
                );
              }
              throw verifyErr;
            }
          }
          if (pending) {
            throw new StoreError(
              "Please confirm your email address first. Check your inbox for the confirmation link",
              403,
              "email_not_verified",
            );
          }
        }
        throw err;
      }
    }

    if (pathname === "/api/auth/google" && method === "POST") {
      const body = await readJson<{ idToken?: string }>(request);
      const claims = await verifyToken(body.idToken ?? "");
      const session = store.loginWithGoogle(claims);
      return json({ session: toClientSession(session), user: session.user }, 200, {
        "set-cookie": sessionCookieHeader(request, session.access_token, SESSION_COOKIE_MAX_AGE),
      });
    }

    if (pathname === "/api/auth/reauth-google" && method === "POST") {
      const user = requireUser(request);
      const body = await readJson<{ idToken?: string }>(request);
      const claims = await verifyToken(body.idToken ?? "");
      assertRecentGoogleAuth(claims, Math.floor(now / 1000));
      store.reauthWithGoogle(user.id, claims, { nowMs: now });
      return withSlidingSession(json({ ok: true }));
    }

    if (pathname === "/api/auth/logout" && method === "POST") {
      const user = getAuthenticatedUser(request);
      if (user) {
        store.revokeUserTokens(user.id);
      }
      return json({ ok: true }, 200, { "set-cookie": sessionCookieHeader(request, "", 0) });
    }

    if (pathname === "/api/auth/update-password" && method === "POST") {
      const user = requireUser(request);
      const body = await readJson<{ password?: string; currentPassword?: string }>(request);
      const session = await store.updatePassword(
        user.id,
        body.password ?? "",
        body.currentPassword,
      );
      return json({ ok: true, session: toClientSession(session), user: session.user }, 200, {
        "set-cookie": sessionCookieHeader(request, session.access_token, SESSION_COOKIE_MAX_AGE),
      });
    }

    if (pathname === "/api/auth/reset-password" && method === "POST") {
      const limitCheck = limiter.consume(`auth:${pathname}:${clientIp}`, 5, HOUR_MS, now);
      if (!limitCheck.allowed) {
        return rateLimitedResponse(limitCheck.retryAfterSeconds);
      }
      const body = await readJson<{ token?: string; password?: string }>(request);
      const session = await store.consumePasswordReset(body.token ?? "", body.password ?? "");
      return json({ session: toClientSession(session), user: session.user }, 200, {
        "set-cookie": sessionCookieHeader(request, session.access_token, SESSION_COOKIE_MAX_AGE),
      });
    }

    if (pathname === "/api/auth/account" && method === "DELETE") {
      const user = requireUser(request);
      const body = await readJson<{ username?: string; password?: string; idToken?: string }>(
        request,
      );
      const googleClaims = body.idToken ? await verifyToken(body.idToken) : undefined;
      await store.deleteAccount(user.id, body.username ?? "", body.password, {
        ...(googleClaims ? { googleClaims } : {}),
        nowMs: now,
      });
      if (body.idToken && googleClaims) {
        await deleteUserDataFromFirestoreRest(googleClaims.uid, body.idToken, {
          fetchImpl: options.firestoreFetch,
        });
        await deleteAuthUser(body.idToken).catch(() => false);
      }
      return json({ success: true }, 200, { "set-cookie": sessionCookieHeader(request, "", 0) });
    }

    // --- Username availability (local dev/test store) ---
    if (pathname === "/api/usernames/available" && method === "GET") {
      const username = url.searchParams.get("username") ?? "";
      const viewer = getAuthenticatedUser(request);
      const localAvailable = store.isUsernameAvailable(username, undefined, {
        forUserId: viewer?.id,
      });
      return json({ available: localAvailable });
    }

    // --- Profiles (local dev/test store) ---
    if (pathname === "/api/profiles/me" && method === "GET") {
      const user = requireUser(request);
      const localProfile = store.getProfileById(user.id);
      return withSlidingSession(json({ profile: localProfile }));
    }

    if (pathname === "/api/profiles/me" && method === "PATCH") {
      const user = requireUser(request);
      const patch = await readJson<Record<string, unknown>>(request);
      const profile = store.updateProfile(user.id, patch);
      return withSlidingSession(json({ profile }));
    }

    if (pathname === "/api/profiles" && method === "POST") {
      const user = requireUser(request);
      const body = await readJson<{ username?: string }>(request);
      const profile = store.createProfile(user.id, body.username ?? "");
      return withSlidingSession(json({ profile }, 201));
    }

    if (pathname.startsWith("/api/profiles/by-username/") && method === "GET") {
      const username = decodeURIComponent(pathname.slice("/api/profiles/by-username/".length));
      return json({ profile: store.getProfileByUsername(username) });
    }

    // --- Custom links (local dev/test store) ---
    const customLinksMatch = pathname.match(/^\/api\/profiles\/([^/]+)\/custom-links$/);
    if (customLinksMatch && method === "GET") {
      const profileId = decodeURIComponent(customLinksMatch[1] ?? "");
      const enabledOnly = url.searchParams.get("enabledOnly") === "true";
      return json({ links: store.listCustomLinks(profileId, enabledOnly) });
    }

    if (pathname === "/api/custom-links" && method === "POST") {
      const user = requireUser(request);
      const body = await readJson<{
        name?: string;
        url?: string;
        icon?: string;
        link_type?: string;
      }>(request);
      const link = store.createCustomLink(user.id, {
        name: body.name ?? "",
        url: body.url ?? "",
        ...(body.icon !== undefined ? { icon: body.icon } : {}),
        ...(body.link_type !== undefined ? { link_type: body.link_type } : {}),
      });
      return withSlidingSession(json({ link }, 201));
    }

    if (pathname === "/api/custom-links/reorder" && method === "POST") {
      const user = requireUser(request);
      const body = await readJson<{ target_profile_id?: string; ordered_ids?: string[] }>(request);
      store.reorderCustomLinks(
        user.id,
        body.target_profile_id ?? user.id,
        Array.isArray(body.ordered_ids) ? body.ordered_ids : [],
      );
      return withSlidingSession(json({ ok: true }));
    }

    const customLinkIdMatch = pathname.match(/^\/api\/custom-links\/([^/]+)$/);
    if (customLinkIdMatch) {
      const user = requireUser(request);
      const linkId = decodeURIComponent(customLinkIdMatch[1] ?? "");
      if (method === "PATCH") {
        const patch = await readJson<Record<string, unknown>>(request);
        const link = store.updateCustomLink(user.id, linkId, patch);
        return withSlidingSession(json({ link }));
      }
      if (method === "DELETE") {
        store.deleteCustomLink(user.id, linkId);
        return withSlidingSession(json({ ok: true }));
      }
    }

    // --- Social link settings (local dev/test store) ---
    const socialSettingsMatch = pathname.match(/^\/api\/profiles\/([^/]+)\/social-settings$/);
    if (socialSettingsMatch && method === "GET") {
      const profileId = decodeURIComponent(socialSettingsMatch[1] ?? "");
      return json({ settings: store.listSocialLinkSettings(profileId) });
    }

    if (pathname === "/api/social-settings" && method === "PUT") {
      const user = requireUser(request);
      const rawBody = await readJson<unknown>(request);
      if (
        !rawBody ||
        typeof rawBody !== "object" ||
        Array.isArray(rawBody) ||
        !Array.isArray((rawBody as { settings?: unknown }).settings)
      ) {
        return json({ error: "settings must be an array", code: "invalid_social_settings" }, 400);
      }
      const parsed = saveSocialLinkSettingsBodySchema.safeParse(rawBody);
      if (!parsed.success) {
        return json({ error: firstError(parsed.error), code: "invalid_social_settings" }, 400);
      }
      store.saveSocialLinkSettings(user.id, parsed.data.settings);
      return withSlidingSession(json({ ok: true }));
    }

    // --- Analytics ---

    if (pathname === "/api/analytics" && method === "GET") {
      const user = requireUser(request);
      const profileId = url.searchParams.get("profileId") ?? user.id;
      const range = parseAnalyticsRange(url.searchParams.get("range"));
      const events = store.getAnalyticsEvents(user.id, profileId);
      const analytics = aggregateAnalyticsEvents(events, range, now);
      return withSlidingSession(json({ ...analytics, events }));
    }

    // --- Media Storage ---
    const storageUploadMatch = pathname.match(/^\/api\/storage\/([^/]+)\/upload$/);
    if (storageUploadMatch && method === "POST") {
      const user = requireUser(request);
      const uploadLimit = limiter.consume(`storage-upload:${user.id}`, 20, HOUR_MS, now);
      if (!uploadLimit.allowed) {
        return rateLimitedResponse(uploadLimit.retryAfterSeconds);
      }
      const bucket = decodeURIComponent(storageUploadMatch[1] ?? "");
      const objectPath = url.searchParams.get("path") ?? "";
      const contentType = request.headers.get("content-type") ?? "";
      const buf = Buffer.from(await request.arrayBuffer());
      if (buf.byteLength === 0 || buf.byteLength > MAX_MEDIA_BYTES) {
        throw new StoreError("File size must be between 1 byte and 6 MB", 400);
      }
      const savedPath = store.saveMediaFile(user.id, bucket, objectPath, buf, contentType);
      return withSlidingSession(json({ path: savedPath }, 201));
    }

    const storageListMatch = pathname.match(/^\/api\/storage\/([^/]+)\/list$/);
    if (storageListMatch && method === "GET") {
      const user = requireUser(request);
      const bucket = decodeURIComponent(storageListMatch[1] ?? "");
      return withSlidingSession(json({ files: store.listMediaFiles(user.id, bucket) }));
    }

    const storageRemoveMatch = pathname.match(/^\/api\/storage\/([^/]+)\/remove$/);
    if (storageRemoveMatch && method === "POST") {
      const user = requireUser(request);
      const bucket = decodeURIComponent(storageRemoveMatch[1] ?? "");
      const body = await readJson<{ paths?: string[] }>(request);
      store.removeMediaFiles(user.id, bucket, Array.isArray(body.paths) ? body.paths : []);
      return withSlidingSession(json({ ok: true }));
    }

    return json({ error: "Not found" }, 404);
  } catch (error) {
    if (error instanceof StoreError) {
      return json({ error: error.message, code: error.code }, error.status);
    }
    console.error("[API error]", error);
    return json({ error: "Internal server error" }, 500);
  }
}
