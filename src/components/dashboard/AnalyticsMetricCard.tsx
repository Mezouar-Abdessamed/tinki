import type { LucideIcon } from "lucide-react";

export function AnalyticsMetricCard({
  label,
  value,
  sublabel,
  hint,
  icon: Icon,
  loading = false,
}: {
  label: string;
  value: number;
  sublabel?: string;
  hint?: string;
  icon: LucideIcon;
  loading?: boolean;
}) {
  return (
    <div className="group/metric min-w-0 p-5 transition-colors hover:bg-secondary/35 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <Icon
          className="h-4 w-4 shrink-0 text-primary transition-transform duration-150 group-hover/metric:scale-110"
          aria-hidden="true"
        />
      </div>
      {loading ? (
        <div className="mt-3 h-9 w-24 animate-pulse rounded-md bg-muted" />
      ) : (
        <>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
            {value.toLocaleString()}
          </p>
          {sublabel ? (
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">{sublabel}</p>
          ) : null}
        </>
      )}
      {hint ? <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
