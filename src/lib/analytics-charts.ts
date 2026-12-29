export interface PieSlicePathInput {
  views: number;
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
