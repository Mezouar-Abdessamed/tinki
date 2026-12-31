export type AnalyticsRange = "7d" | "30d" | "all";

export const ANALYTICS_RANGE_OPTIONS: ReadonlyArray<{
  value: AnalyticsRange;
  label: string;
}> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "all", label: "All time" },
];

export type AnalyticsEventRecord = {
  event_type: string;
  visitor_id: string | null;
  country: string | null;
  platform: string | null;
  custom_link_id: string | null;
  created_at: string | null;
};

export type ProfileAnalytics = {
  views: number;
  clicks: number;
  socialClickVisitors: number;
  byPlatform: Record<string, number>;
  customLinkClicks: number;
  customLinkClickVisitors: number;
  byCustomLink: Record<string, number>;
  byCountry: Record<string, number>;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseAnalyticsRange(value: string | null | undefined): AnalyticsRange {
  if (value === "7d" || value === "30d" || value === "all") return value;
  return "all";
}

export function getRangeCutoffMs(range: AnalyticsRange, nowMs = Date.now()): number | null {
  if (range === "7d") return nowMs - 7 * DAY_MS;
  if (range === "30d") return nowMs - 30 * DAY_MS;
  return null;
}

export function normalizeEventTimestamp(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? new Date(value).toISOString() : null;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isNaN(ms) ? null : value.toISOString();
  }
  if (typeof value === "object") {
    const maybeTs = value as { toDate?: unknown; seconds?: unknown; nanoseconds?: unknown };
    if (typeof maybeTs.toDate === "function") {
      const date = (maybeTs.toDate as () => unknown)();
      if (date instanceof Date && !Number.isNaN(date.getTime())) {
        return date.toISOString();
      }
      return null;
    }
    if (typeof maybeTs.seconds === "number" && Number.isFinite(maybeTs.seconds)) {
      const nanos =
        typeof maybeTs.nanoseconds === "number" && Number.isFinite(maybeTs.nanoseconds)
          ? maybeTs.nanoseconds
          : 0;
      return new Date(maybeTs.seconds * 1000 + Math.floor(nanos / 1_000_000)).toISOString();
    }
  }
  return null;
}

export function aggregateAnalyticsEvents(
  events: ReadonlyArray<AnalyticsEventRecord>,
  range: AnalyticsRange = "all",
  nowMs = Date.now(),
): ProfileAnalytics {
  const cutoffMs = getRangeCutoffMs(range, nowMs);
  const seenVisitors = new Set<string>();
  const seenSocialClickVisitors = new Set<string>();
  const seenCustomLinkClickVisitors = new Set<string>();
  let anonymousViews = 0;
  let clicks = 0;
  let customLinkClicks = 0;
  const byPlatform: Record<string, number> = {};
  const byCustomLink: Record<string, number> = {};
  const byCountry: Record<string, number> = {};
  const seenCountryVisitors = new Set<string>();

  for (const ev of events) {
    if (cutoffMs !== null) {
      if (!ev.created_at) continue;
      const ts = Date.parse(ev.created_at);
      if (Number.isNaN(ts) || ts < cutoffMs) continue;
    }

    if (ev.event_type === "profile_view") {
      const countryCode = ev.country?.trim() || null;
      if (ev.visitor_id) {
        if (!seenVisitors.has(ev.visitor_id)) {
          seenVisitors.add(ev.visitor_id);
        }
        if (countryCode && !seenCountryVisitors.has(ev.visitor_id)) {
          seenCountryVisitors.add(ev.visitor_id);
          byCountry[countryCode] = (byCountry[countryCode] ?? 0) + 1;
        }
      } else {
        anonymousViews += 1;
        if (countryCode) {
          byCountry[countryCode] = (byCountry[countryCode] ?? 0) + 1;
        }
      }
    } else if (ev.event_type === "social_click") {
      clicks += 1;
      if (ev.visitor_id) {
        seenSocialClickVisitors.add(ev.visitor_id);
      }
      if (ev.platform) {
        byPlatform[ev.platform] = (byPlatform[ev.platform] ?? 0) + 1;
      }
    } else if (ev.event_type === "custom_link_click") {
      customLinkClicks += 1;
      if (ev.visitor_id) {
        seenCustomLinkClickVisitors.add(ev.visitor_id);
      }
      if (ev.custom_link_id) {
        byCustomLink[ev.custom_link_id] = (byCustomLink[ev.custom_link_id] ?? 0) + 1;
      }
    }
  }

  return {
    views: seenVisitors.size + anonymousViews,
    clicks,
    socialClickVisitors: seenSocialClickVisitors.size,
    byPlatform,
    customLinkClicks,
    customLinkClickVisitors: seenCustomLinkClickVisitors.size,
    byCustomLink,
    byCountry,
  };
}
