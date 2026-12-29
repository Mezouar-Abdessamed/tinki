import { BarChart3 } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { FlipList } from "@/components/FlipList";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { SocialIcon } from "@/components/SocialIcon";
import { Skeleton } from "@/components/ui/skeleton";
import { computeIntegerAxisTicks } from "@/lib/analytics-charts";
import { useLanguage } from "@/lib/i18n";
import { SOCIAL_PLATFORMS, type SocialKey } from "@/lib/social-platforms";

export function SocialAnalyticsChart({
  activePlatforms,
  byPlatform,
  loading = false,
}: {
  /** Keys of the platforms whose icons are currently live on the public page. */
  activePlatforms: SocialKey[];
  byPlatform: Record<string, number>;
  loading?: boolean;
}) {
  const [hoveredKey, setHoveredKey] = useState<SocialKey | null>(null);
  const [sortBy, setSortBy] = useState<"default" | "clicks">("clicks");
  const sortRef = useRef<HTMLDivElement>(null);
  const { t } = useLanguage();

  const baseData = useMemo(() => {
    const active = new Set(activePlatforms);
    return SOCIAL_PLATFORMS.filter((platform) => active.has(platform.key)).map((platform) => ({
      key: platform.key,
      name: platform.label,
      clicks: byPlatform[platform.key] ?? 0,
      tint: platform.tint,
    }));
  }, [activePlatforms, byPlatform]);

  const data = useMemo(() => {
    if (sortBy === "default") return baseData;
    return [...baseData].sort((a, b) => b.clicks - a.clicks || a.name.localeCompare(b.name));
  }, [baseData, sortBy]);

  const total = baseData.reduce((sum, row) => sum + row.clicks, 0);
  const maxClicks = baseData.reduce((max, row) => Math.max(max, row.clicks), 0);
  const ticks = computeIntegerAxisTicks(maxClicks, 4);
  const axisMax = ticks[ticks.length - 1] ?? 1;

  return (
    <section className="dash-card min-w-0 overflow-hidden border p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold">Social Analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Clicks split across your active social icons.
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
                { key: "clicks", label: "Most clicks" },
                { key: "default", label: "Default" },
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
        <div className="mt-6 space-y-6" aria-busy="true">
          <div className="space-y-3">
            {[
              { labelWidth: "w-14", barWidth: "88%" },
              { labelWidth: "w-12", barWidth: "68%" },
              { labelWidth: "w-16", barWidth: "52%" },
              { labelWidth: "w-12", barWidth: "38%" },
              { labelWidth: "w-14", barWidth: "24%" },
            ].map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-2 py-1"
              >
                <Skeleton className={`ms-auto h-3 ${row.labelWidth} rounded-sm`} />
                <div className="flex h-5 items-center">
                  <Skeleton className="h-4 rounded-e-sm" style={{ width: row.barWidth }} />
                </div>
              </div>
            ))}
            <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-2 pt-1">
              <span />
              <div className="flex justify-between">
                {[0, 1, 2, 3, 4].map((tick) => (
                  <Skeleton key={tick} className="h-3 w-4 rounded-xs opacity-70" />
                ))}
              </div>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="dash-card-inner flex items-center gap-3 border px-3 py-2">
                <Skeleton className="size-4 shrink-0 rounded-sm" />
                <Skeleton className="h-3 w-20 rounded-sm" />
                <Skeleton className="ms-auto h-3 w-8 rounded-sm" />
              </div>
            ))}
          </div>
        </div>
      ) : total === 0 ? (
        <div className="dash-card-inner dash-well mt-5 border border-dashed px-4 py-10 text-center">
          <BarChart3 className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            {activePlatforms.length === 0
              ? "Add or enable a social icon to track clicks here."
              : "No clicks yet. Share your link to start seeing what resonates."}
          </p>
        </div>
      ) : (
        <>
          <div
            className="mt-6 min-h-56 w-full sm:min-h-64"
            dir="ltr"
            role="img"
            aria-label={`Social analytics: ${data.map((row) => `${row.name} ${row.clicks}`).join(", ")}`}
          >
            <FlipList orderKey={data.map((r) => r.key)} className="relative space-y-3 pb-6 pe-2">
              {data.map((row) => {
                const widthPct = axisMax > 0 ? Math.max(0, (row.clicks / axisMax) * 100) : 0;
                const isHovered = hoveredKey === row.key;
                return (
                  <div
                    key={row.key}
                    data-flip-id={row.key}
                    className="group relative grid grid-cols-[76px_minmax(0,1fr)] items-center gap-2 rounded-md py-1 transition-colors hover:bg-secondary/60"
                    onMouseEnter={() => setHoveredKey(row.key)}
                    onMouseLeave={() =>
                      setHoveredKey((current) => (current === row.key ? null : current))
                    }
                    onFocus={() => setHoveredKey(row.key)}
                    onBlur={() =>
                      setHoveredKey((current) => (current === row.key ? null : current))
                    }
                    tabIndex={0}
                  >
                    <span className="truncate pe-1 text-end text-[11px] text-muted-foreground">
                      {row.name}
                    </span>
                    <div className="relative flex h-5 items-center">
                      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                        {ticks.map((tick) => (
                          <span
                            key={tick}
                            className="absolute inset-y-[-5px] border-s border-dashed border-border"
                            style={{ left: `${axisMax > 0 ? (tick / axisMax) * 100 : 0}%` }}
                          />
                        ))}
                      </div>
                      <div
                        className="relative h-4 rounded-e-sm transition-[width] duration-200 motion-reduce:transition-none"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: row.tint,
                        }}
                      />
                      {isHovered ? (
                        <div
                          role="tooltip"
                          className="pointer-events-none absolute -top-9 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-popover px-3 py-1 text-xs text-popover-foreground shadow-md"
                          style={{ left: `${Math.min(Math.max(widthPct, 18), 78)}%` }}
                        >
                          <span className="font-medium">{row.name}:</span>{" "}
                          <span className="font-mono tabular-nums">{row.clicks}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}

              <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-2 pt-1" aria-hidden="true">
                <span />
                <div className="relative h-4">
                  {ticks.map((tick, index) => (
                    <span
                      key={tick}
                      className={`absolute text-[11px] tabular-nums text-muted-foreground ${
                        index === 0
                          ? "translate-x-0"
                          : index === ticks.length - 1
                            ? "-translate-x-full"
                            : "-translate-x-1/2"
                      }`}
                      style={{ left: `${axisMax > 0 ? (tick / axisMax) * 100 : 0}%` }}
                    >
                      {tick}
                    </span>
                  ))}
                </div>
              </div>
            </FlipList>
          </div>

          <FlipList
            as="ul"
            orderKey={data.map((r) => r.key)}
            className="mt-5 grid gap-2 sm:grid-cols-2"
          >
            {data.map((row) => (
              <li
                key={row.key}
                data-flip-id={row.key}
                className="dash-card-inner flex min-w-0 items-center gap-3 border px-3 py-2"
              >
                <SocialIcon platform={row.key} className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate text-sm">{row.name}</span>
                <span className="ms-auto shrink-0 font-mono text-sm font-medium tabular-nums">
                  <AnimatedNumber value={row.clicks} />
                </span>
              </li>
            ))}
          </FlipList>
        </>
      )}
    </section>
  );
}
