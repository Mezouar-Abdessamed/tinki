import { ChevronDown, ChevronUp, Globe2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { FlipList } from "@/components/FlipList";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
  const [sortBy, setSortBy] = useState<"views" | "alpha">("views");
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const { lang, t } = useLanguage();

  const { entries, sortedVisible, total, slices, paths } = useMemo(() => {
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
    const baseVisible = showAll ? nextEntries : nextEntries.slice(0, TOP_COUNT);
    const nextSortedVisible = [...baseVisible].sort((a, b) =>
      sortBy === "alpha"
        ? a.name.localeCompare(b.name)
        : b.views - a.views || a.name.localeCompare(b.name),
    );
    return {
      entries: nextEntries,
      sortedVisible: nextSortedVisible,
      total: nextTotal,
      slices: nextSlices,
      paths: nextPaths,
    };
  }, [byCountry, lang, showAll, sortBy]);

  const hiddenCount = entries.length - TOP_COUNT;
  const hoveredSlice = hoveredCode ? slices.find((row) => row.code === hoveredCode) : null;

  return (
    <section className="dash-card min-w-0 overflow-hidden border p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold">Views by Country</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Countries where your visitors opened your page.
          </p>
        </div>

        {total > 0 && !loading ? (
          <div
            ref={sortRef}
            role="group"
            aria-label={t("Sort by")}
            className="relative inline-flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-1"
          >
            <SlidingIndicator containerRef={sortRef} activeKey={sortBy} variant="layer3" />
            {(
              [
                { key: "views", label: "Views" },
                { key: "alpha", label: "A–Z" },
              ] as const
            ).map((opt) => {
              const active = sortBy === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-indicator-id={opt.key}
                  onClick={() => setSortBy(opt.key)}
                  aria-pressed={active}
                  className={`relative z-10 cursor-pointer rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t(opt.label)}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="mt-6 space-y-5" aria-busy="true">
          <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="relative mx-auto flex size-44 items-center justify-center sm:size-48">
              <Skeleton className="size-full rounded-full" />
              <div className="absolute flex size-24 flex-col items-center justify-center gap-2 rounded-full border border-border/40 bg-[var(--dash-layer-2)]">
                <Skeleton className="h-5 w-10 rounded-md" />
                <Skeleton className="h-3 w-12 rounded-sm opacity-75" />
              </div>
            </div>
            <div className="space-y-3">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Skeleton className="size-3 shrink-0 rounded-xs" />
                  <Skeleton className="h-3 flex-1 rounded-sm" />
                  <Skeleton className="h-3 w-10 shrink-0 rounded-sm" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            {["78%", "56%", "36%"].map((barWidth, idx) => (
              <div
                key={idx}
                className="dash-layer-3 relative flex items-center gap-3 overflow-hidden rounded-lg border px-3 py-2"
              >
                <div
                  className="pointer-events-none absolute inset-y-0 start-0 bg-primary/5"
                  style={{ width: barWidth }}
                  aria-hidden="true"
                />
                <Skeleton className="relative h-3 w-8 shrink-0 rounded-sm" />
                <Skeleton className="relative h-4 w-28 rounded-sm" />
                <Skeleton className="relative ms-auto h-4 w-8 shrink-0 rounded-sm" />
              </div>
            ))}
          </div>
        </div>
      ) : total === 0 ? (
        <div className="dash-card-inner dash-well mt-5 border border-dashed px-4 py-10 text-center">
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
                      stroke="var(--dash-layer-2)"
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
                  className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-popover px-3 py-1 text-xs text-popover-foreground shadow-md"
                >
                  <p className="font-medium">{hoveredSlice.name}</p>
                  <p className="text-muted-foreground tabular-nums">
                    {`${hoveredSlice.views.toLocaleString()} views · ${formatSharePercentage(hoveredSlice.views, total)}`}
                  </p>
                </div>
              ) : null}
            </div>
            <ul className="min-w-0 space-y-3" aria-label="Country percentages">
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

          <FlipList
            as="ul"
            orderKey={sortedVisible.map((row) => row.code)}
            className="mt-5 space-y-2"
          >
            {sortedVisible.map((row) => {
              const share = total > 0 ? row.views / total : 0;
              return (
                <li
                  key={row.code}
                  data-flip-id={row.code}
                  className="dash-layer-3 relative overflow-hidden rounded-lg border"
                >
                  <div
                    className="absolute inset-y-0 start-0 bg-primary/10 transition-[width] duration-300 motion-reduce:transition-none"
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
                      <AnimatedNumber value={row.views} />
                    </span>
                  </div>
                </li>
              );
            })}
          </FlipList>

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
