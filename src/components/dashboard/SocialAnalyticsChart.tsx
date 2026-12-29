import { BarChart3 } from "lucide-react";
import { useState } from "react";

import { SocialIcon } from "@/components/SocialIcon";
import { computeIntegerAxisTicks } from "@/lib/analytics-charts";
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
  const active = new Set(activePlatforms);
  const data = SOCIAL_PLATFORMS.filter((platform) => active.has(platform.key)).map((platform) => ({
    key: platform.key,
    name: platform.label,
    clicks: byPlatform[platform.key] ?? 0,
    tint: platform.tint,
  }));
  const total = data.reduce((sum, row) => sum + row.clicks, 0);
  const maxClicks = data.reduce((max, row) => Math.max(max, row.clicks), 0);
  const ticks = computeIntegerAxisTicks(maxClicks, 4);
  const axisMax = ticks[ticks.length - 1] ?? 1;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6">
      <h2 className="font-display text-lg font-semibold">Social Analytics</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Clicks split across your active social icons.
      </p>

      {loading ? (
        <div className="mt-6 h-64 animate-pulse rounded-lg bg-muted" />
      ) : total === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-border bg-background/60 px-4 py-10 text-center">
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
            <div className="relative space-y-2.5 pb-6 pe-2">
              {data.map((row) => {
                const widthPct = axisMax > 0 ? Math.max(0, (row.clicks / axisMax) * 100) : 0;
                const isHovered = hoveredKey === row.key;
                return (
                  <div
                    key={row.key}
                    className="group relative grid grid-cols-[76px_minmax(0,1fr)] items-center gap-2 rounded-md py-0.5 transition-colors hover:bg-secondary/60"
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
                          className="pointer-events-none absolute -top-9 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1 text-xs text-popover-foreground shadow-md"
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
            </div>
          </div>

          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {data.map((row) => (
              <li
                key={row.key}
                className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-background px-3 py-2"
              >
                <SocialIcon platform={row.key} className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate text-sm">{row.name}</span>
                <span className="ms-auto shrink-0 font-mono text-sm font-medium tabular-nums">
                  {row.clicks}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
