import { SOCIAL_PLATFORMS, type SocialKey } from "@/lib/social-platforms";

export interface PieSlicePathInput {
  views: number;
}

export interface SocialChartRow {
  key: string;
  name: string;
  clicks: number;
  tint: string;
  isActive: boolean;
  isOther?: boolean;
}

export interface CountryChartEntry {
  code: string;
  name: string;
  views: number;
  isUnknown?: boolean;
}

const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

/** Formats an ISO region code with a cached Intl.DisplayNames instance per locale. */
export function formatCountryName(code: string, locale: string): string {
  const key = locale || "en";
  let formatter = displayNamesCache.get(key);
  if (formatter === undefined) {
    try {
      formatter = new Intl.DisplayNames([key], { type: "region" });
    } catch {
      formatter = null;
    }
    displayNamesCache.set(key, formatter);
  }
  try {
    return formatter?.of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatSharePercentage(views: number, total: number): string {
  if (total <= 0) return "0%";
  const share = (views / total) * 100;
  return share < 0.1 && views > 0 ? "<0.1%" : `${share.toFixed(1)}%`;
}

/**
 * Builds Social Analytics rows covering every active platform plus any inactive,
 * removed, or unattributed platforms that recorded clicks so the chart total
 * always matches the Social Clicks summary card.
 */
export function buildSocialChartData(
  activePlatforms: ReadonlyArray<SocialKey>,
  byPlatform: Record<string, number>,
  totalClicks?: number,
  otherLabel = "Other",
): SocialChartRow[] {
  const active = new Set<string>(activePlatforms);
  const rows: SocialChartRow[] = [];
  let knownSum = 0;

  for (const platform of SOCIAL_PLATFORMS) {
    const rawClicks = byPlatform[platform.key] ?? 0;
    const clicks = Number.isFinite(rawClicks) && rawClicks > 0 ? rawClicks : 0;
    knownSum += clicks;
    if (active.has(platform.key) || clicks > 0) {
      rows.push({
        key: platform.key,
        name: platform.label,
        clicks,
        tint: platform.tint,
        isActive: active.has(platform.key),
      });
    }
  }

  let extraPlatformClicks = 0;
  const knownKeys = new Set<string>(SOCIAL_PLATFORMS.map((platform) => platform.key));
  for (const [key, val] of Object.entries(byPlatform)) {
    if (!knownKeys.has(key) && Number.isFinite(val) && val > 0) {
      extraPlatformClicks += val;
    }
  }

  const unattributedClicks =
    typeof totalClicks === "number" && Number.isFinite(totalClicks)
      ? Math.max(0, totalClicks - knownSum - extraPlatformClicks)
      : 0;
  const otherClicks = extraPlatformClicks + unattributedClicks;

  if (otherClicks > 0) {
    rows.push({
      key: "other",
      name: otherLabel,
      clicks: otherClicks,
      tint: "var(--muted-foreground)",
      isActive: false,
      isOther: true,
    });
  }

  return rows;
}

/**
 * Builds sorted country breakdown entries and accounts for views whose country
 * could not be resolved so Total views in the donut chart matches Unique Visitors.
 */
export function buildCountryChartEntries(
  byCountry: Record<string, number>,
  locale: string,
  unknownLabel = "Unknown",
  totalViews?: number,
): CountryChartEntry[] {
  const entries: CountryChartEntry[] = Object.entries(byCountry)
    .filter(([, views]) => Number.isFinite(views) && views > 0)
    .map(([code, views]) => ({
      code,
      name: formatCountryName(code, locale),
      views,
    }));

  const knownTotal = entries.reduce((sum, row) => sum + row.views, 0);
  const unknownViews =
    typeof totalViews === "number" && Number.isFinite(totalViews)
      ? Math.max(0, totalViews - knownTotal)
      : 0;

  if (unknownViews > 0) {
    entries.push({
      code: "--",
      name: unknownLabel,
      views: unknownViews,
      isUnknown: true,
    });
  }

  return entries.sort((a, b) => b.views - a.views || a.name.localeCompare(b.name));
}

/** Computes clean integer X-axis ticks (always starting at 0) for horizontal click bars. */
export function computeIntegerAxisTicks(maxValue: number, targetSteps = 4): number[] {
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? Math.ceil(maxValue) : 0;
  if (safeMax === 0) return [0];
  if (safeMax <= targetSteps) {
    return Array.from({ length: safeMax + 1 }, (_, i) => i);
  }

  const rawStep = safeMax / targetSteps;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const niceFactor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const step = Math.max(1, niceFactor * magnitude);
  const top = Math.ceil(safeMax / step) * step;

  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) {
    ticks.push(v);
  }
  return ticks;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

/**
 * Generates closed SVG path strings for a pie chart starting at 12 o'clock clockwise.
 * Handles the single-slice 100% case with two 180-degree arcs so SVG never collapses it.
 */
export function computePieSlicePaths(
  slices: ReadonlyArray<PieSlicePathInput>,
  cx: number,
  cy: number,
  radius: number,
): string[] {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.views), 0);
  if (total <= 0) return slices.map(() => "");

  const nonZeroCount = slices.filter((s) => s.views > 0).length;
  let currentAngle = 0;

  return slices.map((slice) => {
    const value = Math.max(0, slice.views);
    if (value === 0) return "";

    if (nonZeroCount === 1) {
      const top = polarToCartesian(cx, cy, radius, 0);
      const bottom = polarToCartesian(cx, cy, radius, 180);
      return [
        `M ${top.x.toFixed(3)} ${top.y.toFixed(3)}`,
        `A ${radius} ${radius} 0 1 1 ${bottom.x.toFixed(3)} ${bottom.y.toFixed(3)}`,
        `A ${radius} ${radius} 0 1 1 ${top.x.toFixed(3)} ${top.y.toFixed(3)}`,
        "Z",
      ].join(" ");
    }

    const sweep = (value / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;

    const start = polarToCartesian(cx, cy, radius, startAngle);
    const end = polarToCartesian(cx, cy, radius, endAngle);
    const largeArc = sweep > 180 ? 1 : 0;

    return [
      `M ${cx} ${cy}`,
      `L ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
      `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
      "Z",
    ].join(" ");
  });
}
