import { ChevronDown, ChevronUp, Globe2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  computePieSlicePaths,
  formatCountryName,
  formatSharePercentage,
} from "@/lib/analytics-charts";
import { useLanguage } from "@/lib/i18n";

const TOP_COUNT = 5;
const PIE_SIZE = 200;
const PIE_CENTER = PIE_SIZE / 2;
const PIE_RADIUS = 88;
const SLICE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function CountriesAnalytics({
  byCountry,
  loading = false,
}: {
  /** Country code (ISO 3166-1 alpha-2) → number of profile views. */
  byCountry: Record<string, number>;
  loading?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const { lang } = useLanguage();

  const { entries, total, slices, paths } = useMemo(() => {
    const nextEntries = Object.entries(byCountry)
      .map(([code, views]) => ({ code, name: formatCountryName(code, lang), views }))
      .sort((a, b) => b.views - a.views || a.name.localeCompare(b.name));

    const nextTotal = nextEntries.reduce((sum, row) => sum + row.views, 0);
    const topCountries = nextEntries.slice(0, TOP_COUNT).filter((row) => row.views > 0);
    const otherViews = nextEntries.slice(TOP_COUNT).reduce((sum, row) => sum + row.views, 0);
    const nextSlices = [
      ...topCountries.map((row, index) => ({ ...row, color: SLICE_COLORS[index] })),
      ...(otherViews > 0
        ? [{ code: "other", name: "Other", views: otherViews, color: "var(--muted-foreground)" }]
        : []),
    ];
    const nextPaths = computePieSlicePaths(nextSlices, PIE_CENTER, PIE_CENTER, PIE_RADIUS);
    return { entries: nextEntries, total: nextTotal, slices: nextSlices, paths: nextPaths };
  }, [byCountry, lang]);

  const visible = showAll ? entries : entries.slice(0, TOP_COUNT);
  const hiddenCount = entries.length - TOP_COUNT;
  const hoveredSlice = hoveredCode ? slices.find((row) => row.code === hoveredCode) : null;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6">
      <h2 className="font-display text-lg font-semibold">Views by Country</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Countries where your visitors opened your page.
      </p>

      {loading ? (
        <div className="mt-6 h-48 animate-pulse rounded-lg bg-muted" />
      ) : total === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-border bg-background/60 px-4 py-10 text-center">
          <Globe2 className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            No country breakdown yet. New visits will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div
              dir="ltr"
              className="relative mx-auto flex h-44 w-full max-w-60 items-center justify-center sm:h-52"
              role="img"
              aria-label={`Views by country: ${slices.map((row) => `${row.name} ${formatSharePercentage(row.views, total)}`).join(", ")}`}
            >
              <svg
                viewBox={`0 0 ${PIE_SIZE} ${PIE_SIZE}`}
                className="h-full w-full overflow-visible"
              >
                {slices.map((row, index) => {
                  const d = paths[index];
                  if (!d) return null;
                  const active = hoveredCode === row.code;
                  return (
                    <path
                      key={row.code}
                      d={d}
                      fill={row.color}
                      stroke="var(--surface)"
                      strokeWidth={2}
                      tabIndex={0}
                      className={`cursor-pointer outline-none transition-opacity duration-150 ${
                        hoveredCode && !active ? "opacity-75" : "opacity-100"
                      }`}
                      onMouseEnter={() => setHoveredCode(row.code)}
                      onMouseLeave={() =>
                        setHoveredCode((current) => (current === row.code ? null : current))
                      }
                      onFocus={() => setHoveredCode(row.code)}
                      onBlur={() =>
                        setHoveredCode((current) => (current === row.code ? null : current))
                      }
                    />
                  );
                })}
              </svg>
              {hoveredSlice ? (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
                >
                  <p className="font-medium">{hoveredSlice.name}</p>
                  <p className="text-muted-foreground tabular-nums">
                    {`${hoveredSlice.views.toLocaleString()} views · ${formatSharePercentage(hoveredSlice.views, total)}`}
                  </p>
                </div>
              ) : null}
            </div>
            <ul className="min-w-0 space-y-2.5" aria-label="Country percentages">
              {slices.map((row) => (
                <li
                  key={row.code}
                  className="flex min-w-0 items-center gap-2 text-sm"
                  onMouseEnter={() => setHoveredCode(row.code)}
                  onMouseLeave={() =>
                    setHoveredCode((current) => (current === row.code ? null : current))
                  }
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: row.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 truncate" title={row.name}>
                    {row.name}
                  </span>
                  <span className="ms-auto shrink-0 font-mono text-xs font-medium tabular-nums">
                    {formatSharePercentage(row.views, total)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <ul className="mt-5 space-y-2">
            {visible.map((row) => {
              const share = total > 0 ? row.views / total : 0;
              return (
                <li
                  key={row.code}
                  className="relative overflow-hidden rounded-lg border border-border bg-background"
                >
                  <div
                    className="absolute inset-y-0 start-0 bg-primary/10"
                    style={{ width: `${Math.max(share * 100, 2)}%` }}
                    aria-hidden
                  />
                  <div className="relative flex items-center gap-3 px-3 py-2">
                    <span
                      dir="ltr"
                      className="w-8 shrink-0 font-mono text-xs font-semibold uppercase text-muted-foreground"
                    >
                      {row.code}
                    </span>
                    <span className="truncate text-sm">{row.name}</span>
                    <span className="ms-auto shrink-0 font-mono text-sm font-medium tabular-nums">
                      {row.views}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {hiddenCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 w-full"
              onClick={() => setShowAll((value) => !value)}
            >
              {showAll ? (
                <>
                  Show less <ChevronUp className="ms-1 h-4 w-4" />
                </>
              ) : (
                <>
                  {`See all (${entries.length} countries)`} <ChevronDown className="ms-1 h-4 w-4" />
                </>
              )}
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}
