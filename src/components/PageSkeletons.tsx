import { Skeleton } from "@/components/ui/skeleton";

/**
 * Header block matching dashboard page headers (title + subtitle + optional CTA).
 */
function DashboardHeaderSkeleton({ withAction = false }: { withAction?: boolean }) {
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-2">
        <Skeleton className="h-8 w-44 rounded-lg sm:h-9 sm:w-52" />
        <Skeleton className="h-4 w-64 max-w-full rounded-md sm:w-80" />
      </div>
      {withAction ? <Skeleton className="h-10 w-full shrink-0 rounded-lg sm:w-32" /> : null}
    </div>
  );
}

/**
 * Overview / Analytics skeleton mirroring `/dashboard`.
 */
function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <DashboardHeaderSkeleton />

      <div className="grid gap-5 lg:grid-cols-2">
        {[0, 1].map((idx) => (
          <div key={idx} className="dash-card border p-5 sm:p-6">
            <Skeleton className="h-5 w-36 rounded-md" />
            <Skeleton className="mt-2 h-4 w-56 max-w-full rounded-md" />
            <Skeleton className="mt-5 h-11 w-full rounded-lg" />
          </div>
        ))}
      </div>

      <div className="dash-card-flush grid divide-y divide-border overflow-hidden border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3 w-24 rounded-md" />
              <Skeleton className="h-4 w-4 rounded-sm" />
            </div>
            <Skeleton className="mt-3 h-9 w-24 rounded-md" />
            <Skeleton className="mt-2 h-3 w-28 rounded-md" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="dash-card border p-5 sm:p-6">
          <Skeleton className="h-5 w-36 rounded-md" />
          <Skeleton className="mt-2 h-4 w-52 max-w-full rounded-md" />
          <div className="mt-6 space-y-3">
            {["85%", "64%", "50%", "36%", "22%"].map((width, idx) => (
              <div key={idx} className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3">
                <Skeleton className="ms-auto h-3 w-12 rounded-sm" />
                <Skeleton className="h-4 rounded-sm" style={{ width }} />
              </div>
            ))}
          </div>
        </div>

        <div className="dash-card border p-5 sm:p-6">
          <Skeleton className="h-5 w-36 rounded-md" />
          <Skeleton className="mt-2 h-4 w-52 max-w-full rounded-md" />
          <div className="mt-6 grid items-center gap-5 sm:grid-cols-2">
            <Skeleton className="mx-auto size-40 rounded-full sm:size-44" />
            <div className="space-y-3">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Skeleton className="size-3 shrink-0 rounded-xs" />
                  <Skeleton className="h-3 flex-1 rounded-sm" />
                  <Skeleton className="h-3 w-10 shrink-0 rounded-sm" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * List manager skeleton mirroring `/dashboard/links`.
 */
function LinksSkeleton() {
  return (
    <div className="space-y-8">
      <DashboardHeaderSkeleton withAction />
      {[0, 1].map((section) => (
        <div key={section} className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-44 rounded-md" />
            <Skeleton className="h-4 w-64 max-w-full rounded-md" />
          </div>
          <div className="grid gap-3">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="dash-layer-2 flex min-h-16 items-center gap-3 rounded-xl border px-4 py-3"
              >
                <Skeleton className="h-5 w-5 shrink-0 rounded-sm" />
                <Skeleton className="size-10 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-32 rounded-md" />
                  <Skeleton className="h-3 w-48 max-w-full rounded-md" />
                </div>
                <Skeleton className="hidden h-6 w-10 shrink-0 rounded-full sm:block" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Editor + live preview split skeleton mirroring `/dashboard/customize` and `/dashboard/customize-qr-code`.
 */
function EditorPreviewSkeleton() {
  return (
    <div className="space-y-6">
      <DashboardHeaderSkeleton withAction />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="dash-card space-y-5 border p-5 sm:p-6">
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <Skeleton key={idx} className="h-20 rounded-xl" />
            ))}
          </div>
          <div className="space-y-3">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
        </div>

        <div className="dash-card flex flex-col items-center border p-5 sm:p-6">
          <Skeleton className="h-4 w-24 self-start rounded-md" />
          <Skeleton className="mt-4 h-96 w-full max-w-xs rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

/**
 * Profile/Information/Settings stacked cards skeleton.
 */
function FormCardsSkeleton() {
  return (
    <div className="space-y-6">
      <DashboardHeaderSkeleton />
      <div className="flex gap-2">
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>
      <div className="dash-card space-y-5 border p-5 sm:p-7">
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-3 w-52 max-w-full rounded-md" />
          </div>
        </div>
        <div className="grid gap-4 sm:max-w-md">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="space-y-2">
              <Skeleton className="h-3 w-24 rounded-md" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          ))}
        </div>
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>
    </div>
  );
}

/**
 * Profile preview skeleton mirroring `/dashboard/profile`.
 */
function ProfileOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <DashboardHeaderSkeleton withAction />
      <div className="mx-auto w-full max-w-md">
        <PublicProfileCardSkeleton />
      </div>
    </div>
  );
}

/**
 * Feedback / Ratings list skeleton mirroring `/dashboard/feedback` and `/dashboard/feedbacks`.
 */
function FeedbackListSkeleton() {
  return (
    <div className="space-y-6">
      <DashboardHeaderSkeleton />
      <div className="dash-card border p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-3 w-56 max-w-full rounded-md" />
          </div>
          <div className="flex gap-2">
            {[0, 1, 2, 3, 4].map((idx) => (
              <Skeleton key={idx} className="size-8 rounded-md" />
            ))}
          </div>
        </div>
      </div>
      <div className="space-y-4">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="dash-card space-y-3 border p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-32 rounded-md" />
              <Skeleton className="h-3 w-20 rounded-md" />
            </div>
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-3/4 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Route-aware skeleton rendered inside the dashboard main area while profile/route data loads.
 */
export function DashboardRouteSkeleton({ pathname = "/dashboard" }: { pathname?: string }) {
  const clean = pathname.replace(/\/+$/, "") || "/dashboard";
  let content = <OverviewSkeleton />;

  if (clean.startsWith("/dashboard/links")) {
    content = <LinksSkeleton />;
  } else if (
    clean.startsWith("/dashboard/customize-qr-code") ||
    clean.startsWith("/dashboard/customize")
  ) {
    content = <EditorPreviewSkeleton />;
  } else if (clean.startsWith("/dashboard/profile")) {
    content = <ProfileOverviewSkeleton />;
  } else if (clean.startsWith("/dashboard/feedback")) {
    content = <FeedbackListSkeleton />;
  } else if (
    clean.startsWith("/dashboard/informations") ||
    clean.startsWith("/dashboard/settings") ||
    clean.startsWith("/dashboard/account")
  ) {
    content = <FormCardsSkeleton />;
  }

  return (
    <div
      className="page-transition min-w-0"
      role="status"
      aria-busy="true"
      aria-label="Loading page"
    >
      {content}
    </div>
  );
}

/**
 * Full dashboard shell skeleton shown before auth resolves or on hard refresh.
 */
export function DashboardShellSkeleton({ pathname = "/dashboard" }: { pathname?: string }) {
  return (
    <div
      className="dash-shell flex min-h-screen w-full flex-col overflow-x-clip lg:flex-row"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* Mobile top bar */}
      <div className="flex items-center justify-between px-4 pt-3 lg:hidden">
        <div className="flex flex-1 items-center justify-between rounded-[20px] border border-border/60 bg-[var(--dash-layer-2)] px-3 py-2">
          <Skeleton className="h-7 w-24 rounded-md" />
          <div className="flex items-center gap-2">
            <Skeleton className="size-10 rounded-lg" />
            <Skeleton className="size-10 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Desktop floating glass sidebar */}
      <aside className="hidden w-72 shrink-0 p-4 lg:flex">
        <div className="flex h-full min-h-[calc(100vh-2rem)] w-full flex-col rounded-[24px] border border-border/60 bg-[var(--dash-layer-2)] p-4">
          <Skeleton className="h-8 w-28 rounded-md" />
          <div className="mt-8 flex-1 space-y-2">
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <Skeleton key={idx} className="h-11 w-full rounded-lg" />
            ))}
          </div>
          <div className="space-y-2 border-t border-border/60 pt-4">
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
        </div>
      </aside>

      {/* Main canvas */}
      <main className="min-w-0 flex-1 px-4 pt-5 pb-24 sm:px-8 sm:pt-7 lg:px-12 lg:pt-4 lg:pb-24">
        <div className="mx-auto w-full min-w-0 max-w-6xl">
          <div className="hidden items-center justify-end pb-3 lg:flex">
            <Skeleton className="size-10 rounded-lg" />
          </div>
          <DashboardRouteSkeleton pathname={pathname} />
        </div>
      </main>
    </div>
  );
}

/**
 * Public profile card skeleton matching the structure of `ProfileCard`.
 */
export function PublicProfileCardSkeleton() {
  return (
    <div className="w-full overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
      <Skeleton className="h-32 w-full rounded-none" />
      <div className="relative px-6 pb-8 pt-14 text-center">
        <div className="absolute start-1/2 -top-12 -translate-x-1/2 rounded-full bg-surface p-1">
          <Skeleton className="size-24 rounded-full" />
        </div>
        <Skeleton className="mx-auto h-6 w-40 rounded-md" />
        <Skeleton className="mx-auto mt-2 h-4 w-24 rounded-md" />
        <Skeleton className="mx-auto mt-4 h-4 w-3/4 rounded-md" />
        <Skeleton className="mx-auto mt-2 h-4 w-1/2 rounded-md" />

        <div className="mt-6 flex items-center justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <Skeleton key={idx} className="size-11 rounded-full" />
          ))}
        </div>

        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((idx) => (
            <Skeleton key={idx} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Full-page public profile loading skeleton for `/$username`.
 */
export function PublicProfileSkeleton() {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 sm:py-14"
      role="status"
      aria-busy="true"
      aria-label="Loading profile"
    >
      <div className="page-transition w-full max-w-md">
        <PublicProfileCardSkeleton />
        <div className="mt-7 flex flex-col items-center gap-3">
          <Skeleton className="h-10 w-44 rounded-xl" />
          <Skeleton className="h-6 w-28 rounded-md" />
        </div>
      </div>
    </main>
  );
}

/**
 * Compact form skeleton used inside AuthShell while verifying links or signing in.
 */
export function AuthFormSkeleton({
  fields = 2,
  compact = false,
}: {
  fields?: number;
  compact?: boolean;
}) {
  return (
    <div className="page-transition space-y-4" role="status" aria-busy="true" aria-label="Loading">
      {Array.from({ length: fields }).map((_, idx) => (
        <div key={idx} className="space-y-2">
          <Skeleton className="h-3 w-24 rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
        </div>
      ))}
      <Skeleton className={compact ? "h-10 w-full rounded-md" : "h-11 w-full rounded-md"} />
    </div>
  );
}

/**
 * Subtle fallback shown by the router only during slow route transitions.
 */
export function RoutePendingSkeleton() {
  return (
    <div
      className="flex min-h-screen w-full items-center justify-center bg-background px-4 py-12"
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="page-transition w-full max-w-md space-y-4">
        <Skeleton className="mx-auto h-8 w-32 rounded-lg" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    </div>
  );
}

/**
 * Inline row skeleton used for async lists (e.g. custom links inside MyLinksManager).
 */
export function InlineLinkListSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Loading links">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="dash-layer-2 flex min-h-16 items-center gap-3 rounded-xl border px-4 py-3"
        >
          <Skeleton className="h-5 w-5 shrink-0 rounded-sm" />
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-3 w-48 max-w-full rounded-md" />
          </div>
          <Skeleton className="hidden h-6 w-10 shrink-0 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}
