import { BarChart3, MousePointerClick, Trophy } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { FlipList } from "@/components/FlipList";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { SocialIcon } from "@/components/SocialIcon";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildSocialChartData,
  computeIntegerAxisTicks,
  formatSharePercentage,
} from "@/lib/analytics-charts";
import { useLanguage } from "@/lib/i18n";
import type { SocialKey } from "@/lib/social-platforms";

export function SocialAnalyticsChart({
  activePlatforms,
  byPlatform,
  totalClicks,
  loading = false,
}: {
  /** Keys of the platforms whose icons are currently live on the public page. */
  activePlatforms: SocialKey[];
  byPlatform: Record<string, number>;
  totalClicks?: number;
  loading?: boolean;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"default" | "clicks">("clicks");
  const sortRef = useRef<HTMLDivElement>(null);
  const { t } = useLanguage();

  const baseData = useMemo(
    () => buildSocialChartData(activePlatforms, byPlatform, totalClicks, t("Other")),
    [activePlatforms, byPlatform, totalClicks, t],
  );

  const data = useMemo(() => {
    if (sortBy === "default") return baseData;
    return [...baseData].sort((a, b) => b.clicks - a.clicks || a.name.localeCompare(b.name));
  }, [baseData, sortBy]);

  const topLeader = useMemo(() => {
    const nonOther = baseData.filter((row) => !row.isOther && row.clicks > 0);
    const candidates = nonOther.length > 0 ? nonOther : baseData;
    return (
      [...candidates].sort((a, b) => b.clicks - a.clicks || a.name.localeCompare(b.name))[0] ?? null
    );
  }, [baseData]);

  const total = baseData.reduce((sum, row) => sum + row.clicks, 0);
  const maxClicks = baseData.reduce((max, row) => Math.max(max, row.clicks), 0);
  const ticks = computeIntegerAxisTicks(maxClicks, 4);
  const axisMax = ticks[ticks.length - 1] ?? 1;

  return (
    <section className="dash-card min-w-0 overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-tight">
            {t("Social Analytics")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Clicks split across your social icons.")}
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
        <div className="mt-5 space-y-5" aria-busy="true">
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="dash-card-inner flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="space-y-2">
                  <Skeleton className="h-3 w-20 rounded-sm" />
                  <Skeleton className="h-5 w-24 rounded-sm" />
                </div>
                <Skeleton className="size-8 shrink-0 rounded-sm" />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {[
              { labelWidth: "w-16", barWidth: "88%" },
              { labelWidth: "w-14", barWidth: "68%" },
              { labelWidth: "w-20", barWidth: "52%" },
              { labelWidth: "w-14", barWidth: "38%" },
              { labelWidth: "w-16", barWidth: "24%" },
            ].map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[112px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-2 sm:grid-cols-[128px_minmax(0,1fr)_88px]"
              >
                <div className="flex items-center gap-2">
                  <Skeleton className="size-7 shrink-0 rounded-sm" />
                  <Skeleton className={`h-3 ${row.labelWidth} rounded-sm`} />
                </div>
                <div className="h-5 overflow-hidden rounded-sm bg-muted/55">
                  <Skeleton className="h-full rounded-none" style={{ width: row.barWidth }} />
                </div>
                <Skeleton className="ms-auto h-3 w-12 rounded-sm" />
              </div>
            ))}
            <div className="grid grid-cols-[112px_minmax(0,1fr)_auto] gap-3 pt-1 sm:grid-cols-[128px_minmax(0,1fr)_88px]">
              <span />
              <div className="flex justify-between">
                {[0, 1, 2, 3, 4].map((tick) => (
                  <Skeleton key={tick} className="h-3 w-4 rounded-xs opacity-70" />
                ))}
              </div>
              <span />
            </div>
          </div>
        </div>
      ) : total === 0 ? (
        <div className="dash-card-inner dash-well mt-5 px-4 py-10 text-center">
          <BarChart3 className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm text-muted-foreground">
            {activePlatforms.length === 0
              ? t("Add or enable a social icon to track clicks here.")
              : t("No clicks yet. Share your link to start seeing what resonates.")}
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* High-signal summary strip */}
          <div className="grid gap-3 sm:grid-cols-2">
            {topLeader && topLeader.clicks > 0 ? (
              <div className="dash-card-inner flex min-w-0 items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t("Top platform")}</p>
                  <div className="mt-1 flex min-w-0 items-center gap-2">
                    {topLeader.isOther ? (
                      <MousePointerClick
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <SocialIcon
                        platform={topLeader.key as SocialKey}
                        className="size-4 shrink-0 text-primary"
                      />
                    )}
                    <span className="truncate text-sm font-semibold text-foreground">
                      {topLeader.name}
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                      · {formatSharePercentage(topLeader.clicks, total)}
                    </span>
                  </div>
                </div>
                <span className="dash-layer-3 grid size-8 shrink-0 place-items-center rounded-sm text-primary">
                  <Trophy className="size-4" aria-hidden="true" />
                </span>
              </div>
            ) : null}

            <div className="dash-card-inner flex min-w-0 items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{t("Total clicks")}</p>
                <p className="mt-1 font-display text-lg font-semibold leading-none tracking-tight tabular-nums text-foreground">
                  <AnimatedNumber value={total} />
                </p>
              </div>
              <span className="dash-layer-3 grid size-8 shrink-0 place-items-center rounded-sm text-primary">
                <MousePointerClick className="size-4" aria-hidden="true" />
              </span>
            </div>
          </div>

          {/* Interactive horizontal bar plot with icon labels, full track & inline values */}
          <div
            className="w-full"
            role="img"
            aria-label={`Social analytics: ${data.map((row) => `${row.name} ${row.clicks}`).join(", ")}`}
          >
            <FlipList orderKey={data.map((r) => r.key)} className="space-y-2">
              {data.map((row) => {
                const widthPct = axisMax > 0 ? Math.max(0, (row.clicks / axisMax) * 100) : 0;
                const visualPct = row.clicks > 0 ? Math.max(widthPct, 3) : 0;
                const isActive = activeKey === row.key;
                const isDimmed = activeKey !== null && !isActive;

                return (
                  <div
                    key={row.key}
                    data-flip-id={row.key}
                    tabIndex={0}
                    onMouseEnter={() => setActiveKey(row.key)}
                    onMouseLeave={() =>
                      setActiveKey((current) => (current === row.key ? null : current))
                    }
                    onFocus={() => setActiveKey(row.key)}
                    onBlur={() => setActiveKey((current) => (current === row.key ? null : current))}
                    onClick={() =>
                      setActiveKey((current) => (current === row.key ? null : row.key))
                    }
                    className={`grid cursor-pointer grid-cols-[112px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-2 transition-[opacity,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[128px_minmax(0,1fr)_88px] ${
                      isActive ? "dash-layer-3 bg-primary/10" : "hover:bg-[var(--dash-layer-3)]"
                    } ${isDimmed ? "opacity-55" : "opacity-100"}`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="dash-layer-3 grid size-7 shrink-0 place-items-center rounded-sm text-primary">
                        {row.isOther ? (
                          <MousePointerClick className="size-4" aria-hidden="true" />
                        ) : (
                          <SocialIcon platform={row.key as SocialKey} className="size-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-medium text-foreground sm:text-sm">
                          {row.name}
                        </span>
                        {!row.isActive && !row.isOther ? (
                          <span className="block truncate text-[10px] leading-tight text-muted-foreground">
                            {t("Hidden")}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div
                      dir="ltr"
                      className="relative flex h-5 min-w-0 items-center overflow-hidden rounded-sm bg-muted/60"
                    >
                      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                        {ticks.slice(1, -1).map((tick) => (
                          <span
                            key={tick}
                            className="absolute inset-y-0 w-px bg-foreground/10"
                            style={{ left: `${axisMax > 0 ? (tick / axisMax) * 100 : 0}%` }}
                          />
                        ))}
                      </div>
                      <div
                        className="relative h-full rounded-none transition-[width] duration-300 ease-out motion-reduce:transition-none"
                        style={{
                          width: `${visualPct}%`,
                          backgroundColor: row.tint,
                        }}
                      />
                    </div>

                    <div className="flex shrink-0 items-baseline justify-end gap-1 font-mono tabular-nums">
                      <span className="text-xs font-semibold text-foreground sm:text-sm">
                        <AnimatedNumber value={row.clicks} />
                      </span>
                      <span className="hidden text-[11px] text-muted-foreground sm:inline">
                        · {formatSharePercentage(row.clicks, total)}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Integer X-axis scale aligned directly beneath the bar column */}
              <div
                className="grid grid-cols-[112px_minmax(0,1fr)_auto] gap-3 px-3 pt-1 sm:grid-cols-[128px_minmax(0,1fr)_88px]"
                aria-hidden="true"
              >
                <span />
                <div dir="ltr" className="relative h-4">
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
                <span />
              </div>
            </FlipList>
          </div>
        </div>
      )}
    </section>
  );
}
