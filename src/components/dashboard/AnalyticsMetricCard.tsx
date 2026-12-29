import type { LucideIcon } from "lucide-react";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { Skeleton } from "@/components/ui/skeleton";

export function AnalyticsMetricCard({
  label,
  value,
  sublabel,
  visitorCount,
  hint,
  icon: Icon,
  loading = false,
}: {
  label: string;
  value: number;
  sublabel?: string;
  visitorCount?: number;
  hint?: string;
  icon: LucideIcon;
  loading?: boolean;
}) {
  return (
    <div className="group/metric min-w-0 p-5 transition-colors hover:bg-[var(--dash-layer-3)]/70 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <Icon
          className="h-4 w-4 shrink-0 text-primary transition-transform duration-150 group-hover/metric:scale-110"
          aria-hidden="true"
        />
      </div>
      {loading ? (
        <div className="mt-3 space-y-2" aria-busy="true">
          <Skeleton className="h-9 w-24 rounded-md" />
          <Skeleton className="h-3 w-20 rounded-md" />
        </div>
      ) : (
        <>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
            <AnimatedNumber value={value} />
          </p>
          {typeof visitorCount === "number" && visitorCount > 0 ? (
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              from <AnimatedNumber value={visitorCount} />{" "}
              {visitorCount === 1 ? "visitor" : "visitors"}
            </p>
          ) : sublabel ? (
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">{sublabel}</p>
          ) : null}
        </>
      )}
      {hint ? <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
