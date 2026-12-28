import type { AnalyticsEventRecord } from "@/lib/analytics-aggregate";

export const ANALYTICS_CACHE_PREFIX = "tinki_analytics_cache_v1:";
export const ANALYTICS_MAX_EVENTS_FETCH = 2_000;
export const ANALYTICS_DELTA_MAX_FETCH = 1_000;
export const ANALYTICS_FRESH_TTL_MS = 60_000;
export const ANALYTICS_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const ANALYTICS_DELTA_OVERLAP_MS = 5 * 60 * 1000;

export type CachedAnalyticsEventRecord = AnalyticsEventRecord & {
  id?: string;
};

export type AnalyticsCacheSnapshot = {
  version: 1;
  fetchedAtMs: number;
  latestEventMs: number | null;
  truncated: boolean;
  events: CachedAnalyticsEventRecord[];
};

function getBrowserStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function parseTimestampMs(iso: string | null | undefined): number {
  if (!iso) return Number.NEGATIVE_INFINITY;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
}

function sanitizeNullableString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function sanitizeCachedEvent(raw: unknown): CachedAnalyticsEventRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj["event_type"] !== "string" || !obj["event_type"]) return null;
  const id = typeof obj["id"] === "string" && obj["id"] ? obj["id"] : undefined;
  return {
    ...(id ? { id } : {}),
    event_type: obj["event_type"],
    visitor_id: sanitizeNullableString(obj["visitor_id"]),
    country: sanitizeNullableString(obj["country"]),
    platform: sanitizeNullableString(obj["platform"]),
    custom_link_id: sanitizeNullableString(obj["custom_link_id"]),
    created_at: sanitizeNullableString(obj["created_at"]),
  };
}

export function getLatestEventTimestampMs(
  events: ReadonlyArray<AnalyticsEventRecord>,
): number | null {
  let latest = Number.NEGATIVE_INFINITY;
  for (const ev of events) {
    const ms = parseTimestampMs(ev.created_at);
    if (ms > latest) {
      latest = ms;
    }
  }
  return Number.isFinite(latest) ? latest : null;
}

export function mergeAnalyticsEvents(
  existing: ReadonlyArray<CachedAnalyticsEventRecord>,
  incoming: ReadonlyArray<CachedAnalyticsEventRecord>,
  maxEvents = ANALYTICS_MAX_EVENTS_FETCH,
): CachedAnalyticsEventRecord[] {
  const byId = new Map<string, CachedAnalyticsEventRecord>();
  const unkeyed: CachedAnalyticsEventRecord[] = [];

  for (const item of existing) {
    if (item.id) byId.set(item.id, item);
    else unkeyed.push(item);
  }
  for (const item of incoming) {
    if (item.id) byId.set(item.id, item);
    else unkeyed.push(item);
  }

  const combined = [...byId.values(), ...unkeyed];
  combined.sort((a, b) => parseTimestampMs(b.created_at) - parseTimestampMs(a.created_at));
  return combined.slice(0, Math.max(0, maxEvents));
}

export function toAnalyticsEventRecords(
  events: ReadonlyArray<CachedAnalyticsEventRecord>,
): AnalyticsEventRecord[] {
  return events.map((ev) => ({
    event_type: ev.event_type,
    visitor_id: ev.visitor_id,
    country: ev.country,
    platform: ev.platform,
    custom_link_id: ev.custom_link_id,
    created_at: ev.created_at,
  }));
}

export function readAnalyticsCache(
  profileId: string,
  storage?: Storage | null,
  nowMs = Date.now(),
): AnalyticsCacheSnapshot | null {
  if (!profileId) return null;
  const target = getBrowserStorage(storage);
  if (!target) return null;

  try {
    const raw = target.getItem(`${ANALYTICS_CACHE_PREFIX}${profileId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AnalyticsCacheSnapshot> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      typeof parsed.fetchedAtMs !== "number" ||
      !Number.isFinite(parsed.fetchedAtMs) ||
      !Array.isArray(parsed.events)
    ) {
      return null;
    }

    if (
      nowMs - parsed.fetchedAtMs > ANALYTICS_CACHE_MAX_AGE_MS ||
      parsed.fetchedAtMs > nowMs + 60_000
    ) {
      return null;
    }

    const events: CachedAnalyticsEventRecord[] = [];
    for (const item of parsed.events) {
      const clean = sanitizeCachedEvent(item);
      if (clean) events.push(clean);
    }

    const latestEventMs =
      typeof parsed.latestEventMs === "number" && Number.isFinite(parsed.latestEventMs)
        ? parsed.latestEventMs
        : getLatestEventTimestampMs(events);

    return {
      version: 1,
      fetchedAtMs: parsed.fetchedAtMs,
      latestEventMs,
      truncated: Boolean(parsed.truncated),
      events: events.slice(0, ANALYTICS_MAX_EVENTS_FETCH),
    };
  } catch {
    return null;
  }
}

export function writeAnalyticsCache(
  profileId: string,
  snapshot: AnalyticsCacheSnapshot,
  storage?: Storage | null,
): void {
  if (!profileId) return;
  const target = getBrowserStorage(storage);
  if (!target) return;

  const key = `${ANALYTICS_CACHE_PREFIX}${profileId}`;
  const trimmed: AnalyticsCacheSnapshot = {
    version: 1,
    fetchedAtMs: snapshot.fetchedAtMs,
    latestEventMs: snapshot.latestEventMs,
    truncated: snapshot.truncated,
    events: snapshot.events.slice(0, ANALYTICS_MAX_EVENTS_FETCH),
  };

  try {
    target.setItem(key, JSON.stringify(trimmed));
  } catch {
    try {
      // Retry with a smaller 500-event window if storage quota is tight.
      target.setItem(
        key,
        JSON.stringify({
          ...trimmed,
          truncated: true,
          events: trimmed.events.slice(0, 500),
        }),
      );
    } catch {
      /* ignore storage quota/unavailable errors */
    }
  }
}

export function clearAnalyticsCache(profileId?: string, storage?: Storage | null): void {
  const target = getBrowserStorage(storage);
  if (!target) return;

  try {
    if (profileId) {
      target.removeItem(`${ANALYTICS_CACHE_PREFIX}${profileId}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < target.length; i++) {
      const k = target.key(i);
      if (k && k.startsWith(ANALYTICS_CACHE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      target.removeItem(k);
    }
  } catch {
    /* ignore storage unavailable errors */
  }
}
