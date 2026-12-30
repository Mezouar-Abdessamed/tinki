import { Info, Users, type LucideIcon } from "lucide-react";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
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
    <div className="dash-card tactile-card group/metric flex min-w-0 flex-col justify-between p-5 transition-colors sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
          {hint ? (
            <TooltipProvider delayDuration={120}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`About ${label}`}
                    onClick={(event) => event.preventDefault()}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Info className="h-4 w-4" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent
                  align="start"
                  sideOffset={8}
                  className="max-w-64 rounded-lg bg-popover p-3 text-xs leading-relaxed text-popover-foreground shadow-lg"
                >
                  {hint}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : null}
        </div>
        <Icon
          className="h-4 w-4 shrink-0 text-muted-foreground transition-[transform,color] duration-150 group-hover/metric:scale-110 group-hover/metric:text-foreground"
          aria-hidden="true"
        />
      </div>
      {loading ? (
        <div className="mt-3 flex items-end justify-between gap-3" aria-busy="true">
          <Skeleton className="h-9 w-24 rounded-md" />
          <div className="flex items-center gap-2 pb-1">
            <Skeleton className="size-3 rounded-full" />
            <Skeleton className="h-3 w-16 rounded-sm" />
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <p className="font-display text-3xl font-semibold leading-none tracking-tight tabular-nums sm:text-4xl">
            <AnimatedNumber value={value} />
          </p>
          {typeof visitorCount === "number" && visitorCount > 0 ? (
            <span
              className="inline-flex shrink-0 items-center gap-1 pb-1 text-xs font-medium leading-none text-muted-foreground tabular-nums"
              title={`${visitorCount} unique ${visitorCount === 1 ? "visitor" : "visitors"}`}
            >
              <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80" aria-hidden="true" />
              <span className="text-foreground">
                <AnimatedNumber value={visitorCount} />
              </span>
              <span>{visitorCount === 1 ? "visitor" : "visitors"}</span>
            </span>
          ) : sublabel ? (
            <span className="pb-1 text-xs font-medium leading-none text-muted-foreground tabular-nums">
              {sublabel}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
