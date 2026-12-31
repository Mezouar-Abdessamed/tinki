import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shared sticky Save / Cancel bar skeleton matching `EditActionBar`.
 */
function EditActionBarSkeleton() {
  return (
    <div className="dash-layer-3 flex flex-col gap-3 rounded-[20px] bg-[var(--dash-layer-3)]/95 p-3 shadow-[var(--dash-shadow-3)] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:rounded-[24px] sm:p-4">
      <div className="flex min-w-0 items-center gap-3">
        <Skeleton className="size-8 shrink-0 rounded-lg" />
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-4 w-32 rounded-sm" />
          <Skeleton className="h-3 w-48 max-w-full rounded-sm" />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Skeleton className="h-10 flex-1 rounded-lg sm:w-24 sm:flex-none" />
        <Skeleton className="h-10 flex-1 rounded-lg sm:w-36 sm:flex-none" />
      </div>
    </div>
  );
}

/**
 * Header block matching dashboard page headers (title + optional subtitle + optional CTA or time-range tabs).
 */
function DashboardHeaderSkeleton({
  withSubtitle = true,
  withAction = false,
  withRangeTabs = false,
}: {
  withSubtitle?: boolean;
  withAction?: boolean;
  withRangeTabs?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4 pb-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-2">
        <Skeleton className="h-8 w-44 rounded-lg sm:h-9 sm:w-52" />
        {withSubtitle ? <Skeleton className="h-4 w-64 max-w-full rounded-md sm:w-80" /> : null}
      </div>
      {withRangeTabs ? (
        <div className="dash-layer-2 inline-flex shrink-0 self-start items-center gap-1 rounded-lg p-1 sm:self-auto">
          <Skeleton className="dash-layer-3 h-8 w-16 rounded-sm" />
          <Skeleton className="h-8 w-14 rounded-sm opacity-60" />
          <Skeleton className="h-8 w-16 rounded-sm opacity-60" />
          <Skeleton className="h-8 w-16 rounded-sm opacity-60" />
        </div>
      ) : withAction ? (
        <Skeleton className="h-10 w-full shrink-0 rounded-lg sm:w-32" />
      ) : null}
    </div>
  );
}

/**
 * Overview / Analytics skeleton mirroring `/dashboard`.
 */
function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <DashboardHeaderSkeleton withRangeTabs />

      {/* 3 separated KPI cards matching AnalyticsMetricCard */}
      <div className="grid gap-4 sm:grid-cols-3 lg:gap-6">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="dash-card flex min-w-0 flex-col justify-between p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Skeleton className="h-3 w-24 rounded-md" />
                <Skeleton className="size-4 shrink-0 rounded-full opacity-75" />
              </div>
              <Skeleton className="size-4 shrink-0 rounded-sm" />
            </div>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <Skeleton className="h-9 w-24 rounded-md" />
              {idx > 0 ? (
                <div className="flex items-center gap-2 pb-1">
                  <Skeleton className="size-3 rounded-full" />
                  <Skeleton className="h-3 w-16 rounded-sm" />
                </div>
              ) : (
                <Skeleton className="mb-1 h-3 w-14 rounded-sm opacity-65" />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* 2-column analytics charts */}
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        {/* Social Analytics skeleton */}
        <section className="dash-card min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-5 w-36 rounded-md" />
              <Skeleton className="h-4 w-56 max-w-full rounded-md" />
            </div>
            <div className="dash-layer-2 inline-flex items-center gap-1 rounded-lg p-1">
              <Skeleton className="h-6 w-20 rounded-sm" />
              <Skeleton className="h-6 w-14 rounded-sm opacity-60" />
            </div>
          </div>

          <div className="mt-5 space-y-5">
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
                  <div className="h-5 overflow-hidden rounded-sm bg-muted/60">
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
        </section>

        {/* Views by Country skeleton */}
        <section className="dash-card min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-5 w-36 rounded-md" />
              <Skeleton className="h-4 w-56 max-w-full rounded-md" />
            </div>
            <div className="dash-layer-2 inline-flex items-center gap-1 rounded-lg p-1">
              <Skeleton className="h-6 w-14 rounded-sm" />
              <Skeleton className="h-6 w-12 rounded-sm opacity-60" />
            </div>
          </div>

          <div className="mt-6 space-y-5">
            <div className="dash-card-inner grid items-center gap-6 p-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:p-5">
              <div className="relative mx-auto flex size-44 items-center justify-center sm:size-48">
                <Skeleton className="size-full rounded-full" />
                <div className="absolute flex size-24 flex-col items-center justify-center gap-2 rounded-full bg-[var(--dash-layer-2)] sm:size-28">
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
              {["78%", "56%", "36%", "22%"].map((barWidth, idx) => (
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
                  <Skeleton className="relative ms-auto h-4 w-8 shrink-0 rounded-sm" />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * Shared link row skeleton matching `LinkRow` inside `MyLinksManager`.
 */
function LinkRowSkeleton() {
  return (
    <div className="dash-layer-2 grid min-h-16 min-w-0 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 overflow-hidden rounded-xl px-3 py-3 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:gap-4 sm:px-4 sm:py-2">
      <div className="flex h-10 w-9 shrink-0 items-center justify-center">
        <Skeleton className="h-5 w-4 rounded-sm" />
      </div>
      <div className="dash-layer-3 grid size-10 shrink-0 place-items-center rounded-lg">
        <Skeleton className="size-5 rounded-md" />
      </div>
      <div className="min-w-0 space-y-2">
        <Skeleton className="h-4 w-32 rounded-md" />
        <Skeleton className="h-3 w-48 max-w-full rounded-md" />
      </div>
      <div className="col-span-full flex shrink-0 items-center justify-end gap-2 pt-2 sm:col-span-1 sm:pt-0">
        <Skeleton className="h-6 w-11 rounded-full" />
        <Skeleton className="size-8 rounded-lg" />
        <Skeleton className="size-8 rounded-lg" />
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
      {[4, 3].map((rowCount, section) => (
        <section key={section} className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-48 rounded-md" />
            <Skeleton className="h-4 w-72 max-w-full rounded-md" />
          </div>
          <div className="grid gap-3">
            {Array.from({ length: rowCount }).map((_, row) => (
              <LinkRowSkeleton key={row} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * Reusable live-preview panel skeleton used by editor, profile overview, and account security pages.
 */
function LivePreviewPanelSkeleton({
  withModeToggle = false,
  fillHeight = false,
}: {
  withModeToggle?: boolean;
  fillHeight?: boolean;
}) {
  return (
    <div
      className={fillHeight ? "flex min-w-0 flex-1 flex-col gap-3" : "flex min-w-0 flex-col gap-3"}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-6 w-28 rounded-md" />
        {withModeToggle ? <Skeleton className="h-4 w-24 rounded-full" /> : null}
      </div>

      {withModeToggle ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="dash-layer-2 flex gap-1 rounded-lg p-1">
            <Skeleton className="h-8 w-24 rounded-sm" />
            <Skeleton className="h-8 w-24 rounded-sm opacity-60" />
          </div>
          <Skeleton className="size-9 rounded-lg" />
        </div>
      ) : null}

      <div
        className={
          fillHeight
            ? "dash-card flex h-[460px] flex-col items-center justify-center p-5 sm:h-[540px] sm:p-6 lg:h-auto lg:min-h-0 lg:flex-1"
            : "dash-card flex min-h-96 flex-col items-center justify-center p-5 sm:p-6"
        }
      >
        <div className="w-full max-w-xs">
          <PublicProfileCardSkeleton compact />
        </div>
      </div>
    </div>
  );
}

/**
 * Appearance editor skeleton mirroring `/dashboard/customize`.
 */
function AppearanceSkeleton() {
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="min-w-0 xl:col-start-1 xl:row-start-1">
        <DashboardHeaderSkeleton />
      </div>

      <section className="flex min-w-0 flex-col xl:sticky xl:top-10 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:h-[calc(100dvh-5rem)]">
        <LivePreviewPanelSkeleton withModeToggle fillHeight />
      </section>

      <div className="min-w-0 space-y-6 xl:col-start-1 xl:row-start-2">
        {/* Theme presets card */}
        <section className="dash-card min-w-0 space-y-5 p-5 sm:p-7">
          <div className="space-y-2">
            <Skeleton className="h-5 w-36 rounded-md" />
            <Skeleton className="h-4 w-64 max-w-full rounded-md" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="dash-card-inner flex flex-col justify-between gap-3 p-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-5 rounded-full" />
                  <Skeleton className="size-5 rounded-full" />
                  <Skeleton className="size-5 rounded-full" />
                </div>
                <Skeleton className="h-3 w-16 rounded-sm" />
              </div>
            ))}
          </div>
        </section>

        {/* Page background + media controls card */}
        <section className="dash-card min-w-0 space-y-6 p-5 sm:p-7">
          <div className="space-y-2">
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-4 w-72 max-w-full rounded-md" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Skeleton className="h-10 rounded-lg" />
            <Skeleton className="h-10 rounded-lg opacity-70" />
            <Skeleton className="h-10 rounded-lg opacity-70" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="space-y-2">
                <Skeleton className="h-3 w-24 rounded-sm" />
                <div className="flex items-center gap-3">
                  <Skeleton className="h-11 w-14 shrink-0 rounded-lg" />
                  <Skeleton className="h-11 flex-1 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
          <div className="dash-well space-y-3 rounded-xl p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-4 w-44 rounded-md" />
                <Skeleton className="h-3 w-64 max-w-full rounded-md" />
              </div>
              <Skeleton className="h-9 w-28 shrink-0 rounded-lg" />
            </div>
          </div>
        </section>

        {/* Card colors + icon colors card */}
        <section className="dash-card min-w-0 space-y-5 p-5 sm:p-7">
          <div className="space-y-2">
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-4 w-64 max-w-full rounded-md" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="space-y-2">
                <Skeleton className="h-3 w-28 rounded-sm" />
                <div className="flex items-center gap-3">
                  <Skeleton className="h-11 w-14 shrink-0 rounded-lg" />
                  <Skeleton className="h-11 flex-1 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Typography controls card */}
        <section className="dash-card min-w-0 space-y-6 p-5 sm:p-7">
          <div className="space-y-2">
            <Skeleton className="h-5 w-44 rounded-md" />
            <Skeleton className="h-4 w-72 max-w-full rounded-md" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {[0, 1].map((col) => (
              <div key={col} className="space-y-4">
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-10 w-full rounded-lg" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Skeleton className="h-10 w-full rounded-lg" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                </div>
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </section>

        <EditActionBarSkeleton />
      </div>
    </div>
  );
}

/**
 * QR code studio skeleton mirroring `/dashboard/customize-qr-code`.
 */
function QrCodeEditorSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <DashboardHeaderSkeleton />
      </div>

      {/* Sticky live QR preview card */}
      <section className="dash-card flex min-w-0 flex-col items-center justify-center gap-4 p-5 sm:p-6 lg:sticky lg:top-10 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <Skeleton className="h-6 w-28 rounded-md" />
        <Skeleton className="size-[220px] rounded-xl" />
        <div className="flex items-center gap-2">
          <Skeleton className="size-4 shrink-0 rounded-full" />
          <Skeleton className="h-4 w-44 rounded-sm" />
        </div>
        <Skeleton className="h-9 w-36 rounded-lg" />
      </section>

      {/* Controls card */}
      <section className="dash-card min-w-0 space-y-6 p-5 sm:p-6 lg:col-start-1 lg:row-start-2">
        {/* Quick styles (5 presets) */}
        <div className="space-y-3">
          <Skeleton className="h-4 w-24 rounded-sm" />
          <div className="flex flex-wrap gap-3">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="dash-card-inner flex flex-col items-center gap-2 p-3">
                <Skeleton className="size-14 rounded-md" />
                <Skeleton className="h-3 w-12 rounded-sm" />
              </div>
            ))}
          </div>
        </div>

        {/* Foreground & Background ColorFields */}
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div key={idx} className="space-y-2">
              <Skeleton className="h-4 w-28 rounded-sm" />
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-14 shrink-0 rounded-lg" />
                <Skeleton className="h-11 flex-1 rounded-lg sm:w-32 sm:flex-none" />
              </div>
            </div>
          ))}
        </div>

        {/* Dot shape picker */}
        <div className="space-y-3">
          <Skeleton className="h-4 w-20 rounded-sm" />
          <div className="flex flex-wrap gap-3">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="dash-card-inner flex flex-col items-center gap-2 p-3">
                <Skeleton className="size-14 rounded-md" />
                <Skeleton className="h-3 w-12 rounded-sm" />
              </div>
            ))}
          </div>
        </div>

        {/* Corner shape picker */}
        <div className="space-y-3">
          <Skeleton className="h-4 w-24 rounded-sm" />
          <div className="flex flex-wrap gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="dash-card-inner flex flex-col items-center gap-2 p-3">
                <Skeleton className="size-14 rounded-md" />
                <Skeleton className="h-3 w-12 rounded-sm" />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <Skeleton className="h-8 w-32 rounded-lg" />
        </div>

        <EditActionBarSkeleton />
      </section>
    </div>
  );
}

/**
 * Edit Profile skeleton mirroring `/dashboard/informations` (cover, avatar, framing sliders, inputs, action bar).
 */
function EditProfileSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <DashboardHeaderSkeleton />

      <section className="dash-card space-y-6 p-5 sm:p-7">
        {/* Cover photo + avatar + preview header */}
        <div>
          <div className="relative rounded-t-xl">
            <Skeleton className="h-32 w-full rounded-t-xl sm:h-40" />
            <div className="absolute end-3 top-3 flex items-center gap-2">
              <Skeleton className="h-8 w-28 rounded-lg" />
            </div>
          </div>

          <div className="-mt-10 flex flex-col items-center sm:-mt-14">
            <div className="relative rounded-full bg-[var(--dash-layer-2)] p-1">
              <Skeleton className="size-24 rounded-full sm:size-28" />
              <Skeleton className="absolute bottom-0 end-0 size-8 rounded-full" />
            </div>
            <Skeleton className="mt-5 h-6 w-40 rounded-md" />
            <Skeleton className="mt-2 h-3 w-24 rounded-sm" />
            <Skeleton className="mt-3 h-4 w-64 max-w-full rounded-md" />
            <Skeleton className="mt-2 h-8 w-32 rounded-lg" />
          </div>

          <Skeleton className="mx-auto mt-4 h-3 w-72 max-w-full rounded-sm opacity-75" />

          <div className="dash-well mt-5 grid gap-5 rounded-xl p-4 sm:grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="space-y-3">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-28 rounded-sm" />
                  <Skeleton className="h-4 w-10 rounded-sm" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Inputs inner panel matching ProfileDetailsForm */}
        <div className="grid gap-5 rounded-2xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-2))] p-4 sm:grid-cols-2 sm:p-5">
          <div className="space-y-2">
            <Skeleton className="h-3 w-20 rounded-sm" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-3 w-40 rounded-sm opacity-75" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-20 rounded-sm" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-3 w-44 rounded-sm opacity-75" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Skeleton className="h-3 w-12 rounded-sm" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="ms-auto h-3 w-12 rounded-sm" />
          </div>
        </div>
      </section>

      <EditActionBarSkeleton />
    </div>
  );
}

/**
 * Reusable 2-column settings row card matching `dashboard.settings.tsx`.
 */
function SettingsCardSkeleton({
  titleWidth = "w-28",
  children,
}: {
  titleWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10">
      <div className="flex items-center gap-2 self-start pt-1">
        <Skeleton className="size-4 shrink-0 rounded-sm" />
        <Skeleton className={`h-5 ${titleWidth} rounded-md`} />
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/**
 * Settings skeleton mirroring all 7 sections of `/dashboard/settings`.
 */
function SettingsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <DashboardHeaderSkeleton withSubtitle={false} />

      {/* 1. Account overview */}
      <SettingsCardSkeleton titleWidth="w-28">
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-16 rounded-sm" />
              <Skeleton className="h-4 w-28 rounded-sm" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-3 w-12 rounded-sm" />
              <Skeleton className="h-4 w-52 max-w-full rounded-sm" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3 w-20 rounded-sm" />
              <div className="dash-card-inner dash-layer-3 flex items-center gap-2 py-2 ps-4 pe-2">
                <Skeleton className="h-4 flex-1 rounded-sm" />
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <Skeleton className="size-9 shrink-0 rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </SettingsCardSkeleton>

      {/* 2. Appearance (3 theme buttons + 4 accent swatches) */}
      <SettingsCardSkeleton titleWidth="w-24">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <Skeleton key={idx} className="h-11 rounded-lg" />
            ))}
          </div>
          <div className="rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_45%,var(--dash-layer-2))] p-4">
            <Skeleton className="mb-3 h-4 w-24 rounded-sm" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="dash-card-inner dash-layer-3 flex min-h-12 items-center gap-3 px-3 py-2"
                >
                  <Skeleton className="size-7 shrink-0 rounded-full" />
                  <Skeleton className="h-4 w-16 rounded-sm" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </SettingsCardSkeleton>

      {/* 3. Language (5 language buttons) */}
      <SettingsCardSkeleton titleWidth="w-20">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((idx) => (
            <Skeleton key={idx} className="h-11 rounded-lg" />
          ))}
        </div>
      </SettingsCardSkeleton>

      {/* 4. Notifications */}
      <SettingsCardSkeleton titleWidth="w-24">
        <div className="dash-card-inner dash-layer-3 flex items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0 space-y-2">
            <Skeleton className="h-4 w-36 rounded-sm" />
            <Skeleton className="h-3 w-64 max-w-full rounded-sm opacity-75" />
          </div>
          <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
        </div>
      </SettingsCardSkeleton>

      {/* 5. Public page (toggles + nav rows) */}
      <SettingsCardSkeleton titleWidth="w-24">
        <div className="space-y-2">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="dash-card-inner dash-layer-3 flex items-center justify-between gap-4 px-4 py-3"
            >
              <div className="min-w-0 space-y-2">
                <Skeleton className="h-4 w-36 rounded-sm" />
                <Skeleton className="h-3 w-56 max-w-full rounded-sm opacity-75" />
              </div>
              <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
            </div>
          ))}
          {[0, 1].map((idx) => (
            <div
              key={`link-${idx}`}
              className="dash-card-inner dash-layer-3 flex items-center gap-3 px-4 py-3"
            >
              <Skeleton className="size-4 shrink-0 rounded-sm" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-32 rounded-sm" />
                <Skeleton className="h-3 w-52 max-w-full rounded-sm opacity-75" />
              </div>
              <Skeleton className="size-4 shrink-0 rounded-sm" />
            </div>
          ))}
        </div>
      </SettingsCardSkeleton>

      {/* 6. Account & Security links */}
      <SettingsCardSkeleton titleWidth="w-32">
        <div className="space-y-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="dash-card-inner dash-layer-3 flex items-center gap-3 px-4 py-3"
            >
              <Skeleton className="size-4 shrink-0 rounded-sm" />
              <Skeleton className="h-4 w-32 flex-1 rounded-sm" />
              <Skeleton className="size-4 shrink-0 rounded-sm" />
            </div>
          ))}
        </div>
      </SettingsCardSkeleton>

      {/* 7. Account & Deletion */}
      <SettingsCardSkeleton titleWidth="w-32">
        <Skeleton className="h-10 w-44 rounded-lg" />
      </SettingsCardSkeleton>
    </div>
  );
}

/**
 * Account & Security skeleton mirroring `/dashboard/account` (2-col grid with sticky Live Preview,
 * sign-in details, Change Password form, and Delete Account card).
 */
function AccountSecuritySkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <DashboardHeaderSkeleton />
      </div>

      <section className="flex min-w-0 flex-col lg:sticky lg:top-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-5rem)]">
        <LivePreviewPanelSkeleton fillHeight />
      </section>

      <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
        {/* Email & Connected sign-in methods card */}
        <section className="dash-card min-w-0 p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <Skeleton className="size-5 shrink-0 rounded-sm" />
            <Skeleton className="h-6 w-40 rounded-md" />
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="dash-card-inner dash-layer-3 space-y-2 p-4">
              <div className="flex items-center gap-2">
                <Skeleton className="size-4 rounded-sm" />
                <Skeleton className="h-3 w-12 rounded-sm" />
              </div>
              <Skeleton className="h-4 w-48 max-w-full rounded-sm" />
            </div>
            <div className="dash-card-inner dash-layer-3 space-y-2 p-4">
              <Skeleton className="h-3 w-36 rounded-sm" />
              <Skeleton className="h-4 w-28 rounded-sm" />
            </div>
          </div>
        </section>

        {/* Change Password card */}
        <section className="dash-card min-w-0 p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <Skeleton className="size-5 shrink-0 rounded-sm" />
            <Skeleton className="h-6 w-36 rounded-md" />
          </div>
          <div className="mt-5 grid gap-4 sm:max-w-md">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="space-y-2">
                <Skeleton className="h-4 w-32 rounded-sm" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            ))}
            <div className="flex flex-col gap-3 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-2))] p-3 sm:flex-row sm:items-center sm:justify-between">
              <Skeleton className="h-3 w-32 rounded-sm" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-9 w-20 rounded-lg" />
                <Skeleton className="h-9 w-28 rounded-lg" />
              </div>
            </div>
          </div>
        </section>

        {/* Delete Account card */}
        <section className="dash-card min-w-0 bg-[color-mix(in_oklab,var(--destructive)_6%,var(--dash-layer-2))] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="size-5 shrink-0 rounded-sm" />
            <Skeleton className="h-6 w-32 rounded-md" />
          </div>
          <div className="mt-3 space-y-2">
            <Skeleton className="h-4 w-full rounded-sm" />
            <Skeleton className="h-4 w-3/4 rounded-sm" />
          </div>
          <Skeleton className="mt-5 h-10 w-36 rounded-lg" />
        </section>
      </div>
    </div>
  );
}

/**
 * Profile overview skeleton mirroring `/dashboard/profile`.
 */
function ProfileOverviewSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <DashboardHeaderSkeleton />
      </div>

      <section className="flex min-w-0 flex-col lg:sticky lg:top-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-5rem)]">
        <LivePreviewPanelSkeleton fillHeight />
      </section>

      <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
        {/* Share link card */}
        <section className="dash-card space-y-4 p-5 sm:p-6">
          <Skeleton className="h-5 w-28 rounded-md" />
          <div className="dash-card-inner px-4 py-3">
            <Skeleton className="h-4 w-56 max-w-full rounded-sm" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 min-w-28 flex-1 rounded-lg sm:flex-none" />
            <Skeleton className="h-9 min-w-28 flex-1 rounded-lg sm:flex-none" />
            <Skeleton className="h-9 min-w-28 flex-1 rounded-lg sm:flex-none" />
          </div>
        </section>

        {/* Link preview OG card */}
        <section className="dash-card space-y-4 p-5 sm:p-6">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32 rounded-md" />
            <Skeleton className="h-4 w-72 max-w-full rounded-md" />
          </div>
          <div className="dash-card-inner overflow-hidden">
            <Skeleton className="aspect-[1200/630] w-full rounded-none" />
            <div className="space-y-2 px-4 py-3">
              <Skeleton className="h-3 w-24 rounded-sm" />
              <Skeleton className="h-4 w-48 rounded-sm" />
              <Skeleton className="h-3 w-full rounded-sm" />
            </div>
          </div>
        </section>

        {/* QR code card */}
        <section className="dash-card space-y-4 p-5 sm:p-6">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32 rounded-md" />
            <Skeleton className="h-4 w-64 max-w-full rounded-md" />
          </div>
          <div className="flex flex-col items-center gap-3 pt-2">
            <div className="dash-card-inner p-4">
              <Skeleton className="size-44 rounded-lg" />
            </div>
            <Skeleton className="h-9 w-44 rounded-lg" />
          </div>
        </section>

        {/* Readonly social links card */}
        <section className="dash-card space-y-4 p-5 sm:p-6">
          <Skeleton className="h-5 w-36 rounded-md" />
          <div className="space-y-2">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="dash-card-inner flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-4 shrink-0 rounded-sm" />
                <Skeleton className="h-4 w-24 rounded-sm" />
                <Skeleton className="ms-auto h-3 w-36 rounded-sm" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * Feedback & Review submission skeleton mirroring `/dashboard/feedback`.
 */
function FeedbackSubmitSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <DashboardHeaderSkeleton />

      {/* App rating card */}
      <section className="space-y-3">
        <Skeleton className="h-5 w-24 rounded-md" />
        <div className="dash-card p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-2">
              <Skeleton className="h-4 w-24 rounded-sm" />
              <Skeleton className="h-3 w-64 max-w-full rounded-sm opacity-75" />
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <div className="flex items-center gap-2">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <Skeleton key={idx} className="size-7 rounded-md" />
                ))}
              </div>
              <Skeleton className="h-3 w-28 rounded-sm" />
            </div>
          </div>
        </div>
      </section>

      {/* Written feedback composer card */}
      <section className="space-y-3">
        <Skeleton className="h-5 w-36 rounded-md" />
        <div className="dash-card space-y-5 p-5 sm:p-6">
          <div className="space-y-2">
            <Skeleton className="h-4 w-48 rounded-sm" />
            <Skeleton className="h-3 w-72 max-w-full rounded-sm opacity-75" />
          </div>

          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
          </div>

          <div className="space-y-2">
            <Skeleton className="h-28 w-full rounded-lg" />
            <Skeleton className="ms-auto h-3 w-12 rounded-sm" />
          </div>

          <div className="flex flex-col gap-3 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-2))] p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <Skeleton className="h-3 w-36 rounded-sm" />
            </div>
            <Skeleton className="h-10 w-full rounded-lg sm:h-9 sm:w-36" />
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Admin Feedbacks list skeleton mirroring `/dashboard/feedbacks` (announcement composer,
 * rating distribution, filters, and review feed).
 */
function FeedbackAdminSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <DashboardHeaderSkeleton withAction />

      {/* Admin announcement composer */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Skeleton className="size-4 shrink-0 rounded-sm" />
          <Skeleton className="h-5 w-36 rounded-md" />
        </div>
        <div className="dash-card space-y-4 p-5 sm:p-6">
          <Skeleton className="h-3 w-80 max-w-full rounded-sm opacity-75" />
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
            <div className="space-y-2">
              <Skeleton className="h-4 w-12 rounded-sm" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-16 rounded-sm" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-16 rounded-sm" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-3 w-12 rounded-sm" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>
      </section>

      {/* App ratings distribution card */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-28 rounded-md" />
          <Skeleton className="h-4 w-20 rounded-sm" />
        </div>
        <div className="dash-card grid gap-6 p-5 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-center sm:gap-10 sm:p-7">
          <div className="flex flex-col items-center gap-3 sm:items-start">
            <Skeleton className="h-12 w-24 rounded-lg" />
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4].map((idx) => (
                <Skeleton key={idx} className="size-5 rounded-sm" />
              ))}
            </div>
            <Skeleton className="h-3 w-20 rounded-sm" />
          </div>
          <div className="space-y-3">
            {["76%", "52%", "28%", "16%", "10%"].map((barWidth, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <Skeleton className="h-3 w-3 shrink-0 rounded-xs" />
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                  <Skeleton className="h-full rounded-full" style={{ width: barWidth }} />
                </div>
                <Skeleton className="h-3 w-8 shrink-0 rounded-xs" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Written feedback filters + review feed */}
      <section className="space-y-4">
        <Skeleton className="h-5 w-40 rounded-md" />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-9 w-14 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
          </div>
          <Skeleton className="h-9 w-full rounded-lg sm:w-36" />
        </div>

        <div className="space-y-4">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="dash-card flex items-start gap-4 p-5 sm:p-6">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-28 rounded-md" />
                      <Skeleton className="h-3 w-20 rounded-sm" />
                    </div>
                    <Skeleton className="h-3 w-36 rounded-sm" />
                  </div>
                  <div className="flex items-center gap-1">
                    <Skeleton className="h-9 w-20 rounded-lg" />
                    <Skeleton className="size-9 rounded-lg" />
                  </div>
                </div>
                <Skeleton className="h-4 w-full rounded-md" />
                <Skeleton className="h-4 w-4/5 rounded-md" />
                {idx === 0 ? (
                  <div className="dash-card-inner mt-4 space-y-2 p-4">
                    <Skeleton className="h-3 w-32 rounded-sm" />
                    <Skeleton className="h-4 w-3/4 rounded-md" />
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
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
  } else if (clean.startsWith("/dashboard/customize-qr-code")) {
    content = <QrCodeEditorSkeleton />;
  } else if (clean.startsWith("/dashboard/customize")) {
    content = <AppearanceSkeleton />;
  } else if (clean.startsWith("/dashboard/profile")) {
    content = <ProfileOverviewSkeleton />;
  } else if (clean.startsWith("/dashboard/informations")) {
    content = <EditProfileSkeleton />;
  } else if (clean.startsWith("/dashboard/settings")) {
    content = <SettingsSkeleton />;
  } else if (clean.startsWith("/dashboard/account")) {
    content = <AccountSecuritySkeleton />;
  } else if (clean.startsWith("/dashboard/feedbacks")) {
    content = <FeedbackAdminSkeleton />;
  } else if (clean.startsWith("/dashboard/feedback")) {
    content = <FeedbackSubmitSkeleton />;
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
  const navGroups = [
    ["w-24"],
    ["w-20", "w-28", "w-24", "w-28"],
    ["w-24", "w-20", "w-28"],
    ["w-24"],
  ];

  return (
    <div
      className="dash-shell flex min-h-dvh w-full flex-col overflow-x-clip lg:flex-row"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* Mobile floating glass top bar */}
      <div className="px-3 pt-3 sm:px-6 sm:pt-4 lg:hidden">
        <div className="sidebar-glass grid h-14 w-full grid-cols-[auto_1fr_auto] items-center gap-2 rounded-[20px] px-3 sm:h-16 sm:gap-3 sm:rounded-[24px] sm:px-4">
          <Skeleton className="size-11 rounded-lg" />
          <Skeleton className="mx-auto h-7 w-24 rounded-md" />
          <div className="flex items-center gap-2">
            <Skeleton className="size-11 rounded-lg" />
            <Skeleton className="size-11 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Desktop floating glass sidebar matching DashboardSidebar (`w-64 rounded-[24px]`) */}
      <aside className="sidebar-glass hidden w-64 shrink-0 rounded-[24px] lg:sticky lg:top-4 lg:my-4 lg:ms-4 lg:flex lg:h-[calc(100dvh-2rem)] lg:flex-col lg:justify-between lg:gap-4 lg:px-4 lg:py-4">
        <div className="space-y-4">
          <div className="flex items-center gap-3 border-b border-foreground/[0.08] px-2 pb-3 pt-1 dark:border-white/[0.09]">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <span
              aria-hidden="true"
              className="h-5 w-px shrink-0 rounded-full bg-foreground/[0.1] dark:bg-white/[0.14]"
            />
            <Skeleton className="h-6 w-20 rounded-md" />
          </div>
          <nav className="flex flex-col" aria-label="Loading navigation">
            {navGroups.map((widths, groupIdx) => (
              <div
                key={groupIdx}
                className={
                  groupIdx > 0
                    ? "mt-3 flex flex-col gap-1 border-t border-foreground/[0.07] pt-3 dark:border-white/[0.08]"
                    : "flex flex-col gap-1"
                }
              >
                <div className="px-3 pb-1">
                  <Skeleton className="h-3 w-14 rounded-sm opacity-60" />
                </div>
                {widths.map((width, itemIdx) => (
                  <div
                    key={itemIdx}
                    className={`flex min-h-10 items-center gap-3 rounded-lg px-3 ${
                      groupIdx === 0 && itemIdx === 0 ? "bg-primary/10" : ""
                    }`}
                  >
                    <Skeleton className="size-4 shrink-0 rounded-sm" />
                    <Skeleton className={`h-4 ${width} rounded-md`} />
                  </div>
                ))}
              </div>
            ))}
          </nav>
        </div>

        <div className="space-y-1 rounded-xl bg-foreground/[0.035] p-1 dark:bg-white/[0.04]">
          <div className="flex h-10 items-center gap-3 rounded-lg px-3">
            <Skeleton className="size-4 shrink-0 rounded-sm" />
            <Skeleton className="h-4 w-20 rounded-md" />
            <Skeleton className="ms-auto h-5 w-9 rounded-full" />
          </div>
          <div className="flex h-10 items-center gap-3 rounded-lg px-3">
            <Skeleton className="size-4 shrink-0 rounded-sm" />
            <Skeleton className="h-4 w-16 rounded-md" />
          </div>
        </div>
      </aside>

      {/* Main canvas */}
      <main className="min-w-0 flex-1 px-4 pt-5 pb-20 sm:px-8 sm:pt-7 lg:px-12 lg:pt-4 lg:pb-12">
        <div className="mx-auto w-full min-w-0 max-w-6xl">
          <div className="hidden items-center justify-end gap-2 pb-3 lg:flex">
            <Skeleton className="size-10 rounded-lg" />
            <Skeleton className="size-10 rounded-lg" />
          </div>
          <DashboardRouteSkeleton pathname={pathname} />
        </div>
      </main>

      {/* Help chat floating launcher silhouette */}
      <div className="fixed bottom-4 end-4 z-40 sm:bottom-5 sm:end-5">
        <Skeleton className="size-12 rounded-2xl shadow-lg" />
      </div>
    </div>
  );
}

/**
 * Public profile card skeleton matching the structure of `ProfileCard`.
 */
export function PublicProfileCardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className="public-card public-layer-2 w-full overflow-hidden">
      <Skeleton className={compact ? "h-24 w-full rounded-none" : "h-32 w-full rounded-none"} />
      <div className={compact ? "px-5 pb-6 sm:px-6" : "px-5 pb-5 sm:px-7 sm:pb-7"}>
        <div className={compact ? "-mt-10 flex justify-center" : "-mt-12 flex justify-center"}>
          <div className="rounded-full bg-[var(--public-layer-2)] p-1">
            <Skeleton className={compact ? "size-20 rounded-full" : "size-24 rounded-full"} />
          </div>
        </div>
        <div className="mt-3 text-center">
          <Skeleton className="mx-auto h-6 w-40 rounded-sm" />
          <Skeleton className="mx-auto mt-2 h-4 w-24 rounded-sm" />
          <Skeleton className="mx-auto mt-4 h-4 w-3/4 rounded-sm" />
          <Skeleton className="mx-auto mt-2 h-4 w-1/2 rounded-sm" />
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <Skeleton key={idx} className={compact ? "size-9 rounded-lg" : "size-11 rounded-lg"} />
          ))}
        </div>

        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((idx) => (
            <Skeleton key={idx} className="h-12 w-full rounded-lg" />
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
      className="public-shell flex min-h-dvh flex-col items-center justify-center px-4 py-8 sm:py-10"
      role="status"
      aria-busy="true"
      aria-label="Loading profile"
    >
      <div className="page-transition w-full max-w-md">
        <PublicProfileCardSkeleton />
        <div className="mt-7 flex flex-col items-center gap-3">
          <Skeleton className="h-10 w-44 rounded-lg" />
          <Skeleton className="h-6 w-28 rounded-sm" />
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
          <Skeleton className="h-3 w-24 rounded-sm" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      ))}
      <Skeleton className={compact ? "h-10 w-full rounded-lg" : "h-11 w-full rounded-lg"} />
    </div>
  );
}

/**
 * Subtle fallback shown by the router only during slow route transitions.
 */
export function RoutePendingSkeleton() {
  return (
    <div
      className="public-shell flex min-h-dvh w-full items-center justify-center px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="page-transition w-full max-w-md space-y-4">
        <Skeleton className="mx-auto h-8 w-32 rounded-lg" />
        <Skeleton className="h-44 w-full rounded-[2rem]" />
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
        <LinkRowSkeleton key={idx} />
      ))}
    </div>
  );
}
