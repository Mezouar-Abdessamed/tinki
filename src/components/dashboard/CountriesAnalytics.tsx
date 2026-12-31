import { ChevronDown, ChevronUp, Globe2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { FlipList } from "@/components/FlipList";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildCountryChartEntries,
  computePieSlicePaths,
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
  totalViews,
  loading = false,
}: {
  /** Country code (ISO 3166-1 alpha-2) → number of profile views. */
  byCountry: Record<string, number>;
  /** Total unique profile views so views without resolved country are accounted for. */
  totalViews?: number;
  loading?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const [sortBy, setSortBy] = useState<"views" | "alpha">("views");
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const { lang, t } = useLanguage();

  const { entries, sortedVisible, total, slices, paths, colorByCode } = useMemo(() => {
    const unknownLabel = t("Unknown");
    const nextEntries = buildCountryChartEntries(byCountry, lang, unknownLabel, totalViews);

    const nextTotal = nextEntries.reduce((sum, row) => sum + row.views, 0);
    const knownEntries = nextEntries.filter((row) => !row.isUnknown);
    const unknownEntry = nextEntries.find((row) => row.isUnknown) ?? null;
    const topCountries = knownEntries.slice(0, TOP_COUNT).filter((row) => row.views > 0);
    const otherViews = knownEntries.slice(TOP_COUNT).reduce((sum, row) => sum + row.views, 0);
    const unknownSliceColor =
      otherViews > 0
        ? "color-mix(in oklab, var(--muted-foreground) 55%, var(--border))"
        : "var(--muted-foreground)";

    const nextSlices = [
      ...topCountries.map((row, index) => ({
        ...row,
        color: SLICE_COLORS[index] ?? "var(--chart-1)",
      })),
      ...(otherViews > 0
        ? [
            {
              code: "other",
              name: t("Other"),
              views: otherViews,
              color: "var(--muted-foreground)",
            },
          ]
        : []),
      ...(unknownEntry
        ? [
            {
              code: unknownEntry.code,
              name: unknownEntry.name,
              views: unknownEntry.views,
              color: unknownSliceColor,
            },
          ]
        : []),
    ];
    const nextColorByCode = new Map<string, string>();
    for (const slice of nextSlices) {
      if (slice.code !== "other") {
        nextColorByCode.set(slice.code, slice.color);
      }
    }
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
      colorByCode: nextColorByCode,
    };
  }, [byCountry, lang, showAll, sortBy, t, totalViews]);

  const hiddenCount = entries.length - TOP_COUNT;
  const activeCode = hoveredCode ?? selectedCode;
  const activeSlice = activeCode
    ? (slices.find((row) => row.code === activeCode) ??
      entries.find((row) => row.code === activeCode) ??
      null)
    : null;

  function toggleSelected(code: string) {
    setSelectedCode((current) => (current === code ? null : code));
  }

  return (
    <section className="dash-card min-w-0 overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-tight">
            {t("Views by Country")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Countries where your visitors opened your page.")}
          </p>
        </div>

        {total > 0 && !loading ? (
          <div
            ref={sortRef}
            role="group"
            aria-label={t("Sort by")}
            className="dash-layer-2 relative inline-flex items-center gap-1 rounded-lg p-1"
          >
            <SlidingIndicator
              containerRef={sortRef}
              activeKey={sortBy}
              variant="layer3"
              className="rounded-sm"
            />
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
                  className={`relative z-10 cursor-pointer rounded-sm px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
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
          <div className="dash-card-inner grid items-center gap-6 p-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:p-5">
            <div className="relative mx-auto flex size-44 items-center justify-center sm:size-48">
              <Skeleton className="size-full rounded-full" />
              <div className="absolute flex size-24 flex-col items-center justify-center gap-2 rounded-full bg-[var(--dash-layer-2)] shadow-xs sm:size-28">
                <Skeleton className="h-5 w-10 rounded-sm" />
                <Skeleton className="h-3 w-12 rounded-sm opacity-75" />
              </div>
            </div>
            <div className="space-y-3">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="flex items-center gap-2 px-2 py-1">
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
                className="dash-card-inner dash-layer-3 relative flex items-center gap-3 overflow-hidden px-3 py-2"
              >
                <div
                  className="pointer-events-none absolute inset-y-0 start-0 bg-primary/5"
                  style={{ width: barWidth }}
                  aria-hidden="true"
                />
                <Skeleton className="relative h-3 w-8 shrink-0 rounded-sm" />
                <Skeleton className="relative h-4 w-28 rounded-sm" />
                <Skeleton className="relative ms-auto h-4 w-12 shrink-0 rounded-sm" />
              </div>
            ))}
          </div>
        </div>
      ) : total === 0 ? (
        <div className="dash-card-inner dash-well mt-5 px-4 py-10 text-center">
          <Globe2 className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm text-muted-foreground">
            {t("No country breakdown yet. New visits will appear here automatically.")}
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          <div className="dash-card-inner grid items-center gap-6 p-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:p-5">
            {/* Interactive donut chart with center focal readout */}
            <div
              dir="ltr"
              className="relative mx-auto flex size-44 shrink-0 items-center justify-center sm:size-48"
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
                  const isActive = activeCode === row.code;
                  const isDimmed = activeCode !== null && !isActive;
                  return (
                    <path
                      key={row.code}
                      d={d}
                      fill={row.color}
                      stroke="var(--dash-layer-2)"
                      strokeWidth={2.5}
                      tabIndex={0}
                      style={{
                        transformOrigin: `${PIE_CENTER}px ${PIE_CENTER}px`,
                      }}
                      className={`cursor-pointer outline-none transition-[opacity,transform] duration-150 focus-visible:stroke-foreground ${
                        isActive
                          ? "scale-[1.03] opacity-100"
                          : isDimmed
                            ? "opacity-45"
                            : "opacity-100"
                      }`}
                      onMouseEnter={() => setHoveredCode(row.code)}
                      onMouseLeave={() =>
                        setHoveredCode((current) => (current === row.code ? null : current))
                      }
                      onFocus={() => setHoveredCode(row.code)}
                      onBlur={() =>
                        setHoveredCode((current) => (current === row.code ? null : current))
                      }
                      onClick={() => toggleSelected(row.code)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleSelected(row.code);
                        }
                      }}
                    />
                  );
                })}
              </svg>

              {/* Center donut hub displaying total views or hovered/selected slice metrics */}
              <div className="pointer-events-none absolute flex size-24 flex-col items-center justify-center rounded-full bg-[var(--dash-layer-2)] px-2 text-center shadow-sm sm:size-28">
                {activeSlice ? (
                  <>
                    <span className="max-w-full truncate text-[11px] font-medium leading-tight text-muted-foreground">
                      {activeSlice.name}
                    </span>
                    <span className="mt-1 font-display text-lg font-semibold leading-none tracking-tight tabular-nums text-foreground sm:text-xl">
                      {activeSlice.views.toLocaleString()}
                    </span>
                    <span className="mt-1 font-mono text-[11px] font-medium leading-none tabular-nums text-primary">
                      {formatSharePercentage(activeSlice.views, total)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-medium leading-tight text-muted-foreground">
                      {t("Total views")}
                    </span>
                    <span className="mt-1 font-display text-xl font-semibold leading-none tracking-tight tabular-nums text-foreground sm:text-2xl">
                      <AnimatedNumber value={total} />
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Synchronized interactive legend */}
            <ul className="min-w-0 space-y-1" aria-label="Country percentages">
              {slices.map((row) => {
                const isActive = activeCode === row.code;
                const isDimmed = activeCode !== null && !isActive;
                return (
                  <li key={row.code}>
                    <button
                      type="button"
                      onClick={() => toggleSelected(row.code)}
                      onMouseEnter={() => setHoveredCode(row.code)}
                      onMouseLeave={() =>
                        setHoveredCode((current) => (current === row.code ? null : current))
                      }
                      onFocus={() => setHoveredCode(row.code)}
                      onBlur={() =>
                        setHoveredCode((current) => (current === row.code ? null : current))
                      }
                      aria-pressed={selectedCode === row.code}
                      className={`flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-start text-sm transition-[opacity,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isActive ? "bg-muted/70" : "hover:bg-muted/40"
                      } ${isDimmed ? "opacity-55" : "opacity-100"}`}
                    >
                      <span
                        className="size-3 shrink-0 rounded-xs"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <span
                        className="min-w-0 flex-1 truncate font-medium text-foreground"
                        title={row.name}
                      >
                        {row.name}
                      </span>
                      <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-muted-foreground">
                        {formatSharePercentage(row.views, total)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Ranked breakdown bars synced with slice palette */}
          <FlipList as="ul" orderKey={sortedVisible.map((row) => row.code)} className="space-y-2">
            {sortedVisible.map((row) => {
              const share = total > 0 ? row.views / total : 0;
              const sliceColor = colorByCode.get(row.code) ?? "var(--primary)";
              const isActive = activeCode === row.code;

              return (
                <li
                  key={row.code}
                  data-flip-id={row.code}
                  onMouseEnter={() => setHoveredCode(row.code)}
                  onMouseLeave={() =>
                    setHoveredCode((current) => (current === row.code ? null : current))
                  }
                  onClick={() => toggleSelected(row.code)}
                  className={`dash-card-inner dash-layer-3 relative cursor-pointer overflow-hidden transition-colors duration-150 ${
                    isActive ? "bg-[var(--dash-layer-3-hover)]" : ""
                  }`}
                >
                  <div
                    className="absolute inset-y-0 start-0 transition-[width] duration-300 motion-reduce:transition-none"
                    style={{
                      width: `${Math.max(share * 100, 2)}%`,
                      backgroundColor: sliceColor,
                      opacity: isActive ? 0.18 : 0.11,
                    }}
                    aria-hidden
                  />
                  <div className="relative flex items-center gap-3 px-3 py-2">
                    <span
                      dir="ltr"
                      className="w-8 shrink-0 font-mono text-xs font-semibold uppercase text-muted-foreground"
                    >
                      {row.code}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {row.name}
                    </span>
                    <span className="ms-auto flex shrink-0 items-baseline gap-1 font-mono tabular-nums">
                      <span className="text-sm font-semibold text-foreground">
                        <AnimatedNumber value={row.views} />
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        · {formatSharePercentage(row.views, total)}
                      </span>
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
              className="mt-1 w-full"
              onClick={() => setShowAll((value) => !value)}
            >
              {showAll ? (
                <>
                  {t("Show less")} <ChevronUp className="ms-1 h-4 w-4" />
                </>
              ) : (
                <>
                  {t(`See all (${entries.length} countries)`)}{" "}
                  <ChevronDown className="ms-1 h-4 w-4" />
                </>
              )}
            </Button>
          ) : null}
        </div>
      )}
    </section>
  );
}
