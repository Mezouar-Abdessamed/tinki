import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, Link2, MousePointerClick } from "lucide-react";

import { SlidingIndicator } from "@/components/SlidingIndicator";
import { CountriesAnalytics } from "@/components/dashboard/CountriesAnalytics";
import { SocialAnalyticsChart } from "@/components/dashboard/SocialAnalyticsChart";
import { AnalyticsMetricCard } from "@/components/dashboard/AnalyticsMetricCard";
import {
  ANALYTICS_RANGE_OPTIONS,
  aggregateAnalyticsEvents,
  fetchMyAnalyticsEvents,
  type AnalyticsRange,
} from "@/lib/analytics";
import { fetchSocialLinkSettings } from "@/lib/social-link-settings";
import { SOCIAL_PLATFORMS } from "@/lib/social-platforms";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Tinki" },
      {
        name: "description",
        content:
          "Track real visits, link clicks, top platforms, and audience countries on your Tinki page.",
      },
      { property: "og:title", content: "Dashboard — Tinki" },
      {
        property: "og:description",
        content:
          "Track real visits, link clicks, top platforms, and audience countries on your Tinki page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardHome,
});

function DashboardHome() {
  const { profile } = useMyProfile();
  const profileId = profile?.id ?? "";
  const [range, setRange] = useState<AnalyticsRange>("all");
  const rangeGroupRef = useRef<HTMLDivElement>(null);

  const analyticsQuery = useQuery({
    queryKey: ["analytics", profileId],
    queryFn: () => fetchMyAnalyticsEvents(profileId),
    enabled: Boolean(profileId),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

  const socialSettingsQuery = useQuery({
    queryKey: ["social-link-settings", profileId],
    queryFn: () => fetchSocialLinkSettings(profileId),
    enabled: Boolean(profileId),
  });

  const analytics = useMemo(
    () => (analyticsQuery.data ? aggregateAnalyticsEvents(analyticsQuery.data, range) : undefined),
    [analyticsQuery.data, range],
  );

  if (!profile) return null;

  const loading = analyticsQuery.isLoading;

  // "Active" icons: the platform has a link and its toggle is on — the same
  // icons visitors see on the public page.
  const enabledByPlatform = new Map(
    (socialSettingsQuery.data ?? []).map((setting) => [setting.platform, setting.enabled]),
  );
  const activePlatforms = SOCIAL_PLATFORMS.filter(
    (platform) =>
      typeof profile[platform.field] === "string" &&
      profile[platform.field]!.trim().length > 0 &&
      (enabledByPlatform.get(platform.key) ?? true),
  );
  // "Social Clicks" shows all clicks in the selected time range (analytics.clicks),
  // not a sum over currently-active platforms. Filtering by active state here
  // made the number silently drop when a link was removed or toggled off,
  // even though those clicks are still recorded. Active-platform filtering
  // belongs only to the chart breakdown below.

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {`Live performance for /${profile.username} — your own visits excluded.`}
          </p>
        </div>

        <div
          ref={rangeGroupRef}
          role="group"
          aria-label="Time range"
          className="dash-layer-2 relative inline-flex shrink-0 self-start items-center gap-1 rounded-lg border p-1 sm:self-auto"
        >
          <SlidingIndicator
            containerRef={rangeGroupRef}
            activeKey={range}
            variant="layer3"
            className="dash-layer-3"
          />
          {ANALYTICS_RANGE_OPTIONS.map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                data-indicator-id={option.value}
                onClick={() => setRange(option.value)}
                className={`relative z-10 min-h-10 shrink-0 rounded-sm border border-transparent px-4 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background sm:min-h-9 ${
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </header>

      {analyticsQuery.isError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          We couldn't load your statistics right now. Please refresh the page
        </p>
      ) : (
        <>
          <div className="dash-card-flush grid divide-y divide-border overflow-hidden border sm:grid-cols-3 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse">
            <AnalyticsMetricCard
              label="Unique Visitors"
              value={analytics?.views ?? 0}
              hint="Unique people who opened your page — your own browser is never counted."
              icon={Eye}
              loading={loading}
            />
            <AnalyticsMetricCard
              label="Social Clicks"
              value={analytics?.clicks ?? 0}
              visitorCount={analytics?.socialClickVisitors}
              hint="Total taps across your social icons, including platforms you've hidden or removed."
              icon={MousePointerClick}
              loading={loading}
            />
            <AnalyticsMetricCard
              label="Custom Link Clicks"
              value={analytics?.customLinkClicks ?? 0}
              visitorCount={analytics?.customLinkClickVisitors}
              hint="Times visitors opened your websites, phone numbers, emails, or custom buttons."
              icon={Link2}
              loading={loading}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
            <SocialAnalyticsChart
              activePlatforms={activePlatforms.map((platform) => platform.key)}
              byPlatform={analytics?.byPlatform ?? {}}
              loading={loading}
            />

            <CountriesAnalytics byCountry={analytics?.byCountry ?? {}} loading={loading} />
          </div>
        </>
      )}
    </div>
  );
}
