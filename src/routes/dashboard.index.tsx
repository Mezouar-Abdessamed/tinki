import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, Link2, MousePointerClick } from "lucide-react";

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
import { SOCIAL_PLATFORMS } from "@/lib/profile-validation";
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

  const analyticsQuery = useQuery({
    queryKey: ["analytics", profileId],
    queryFn: () => fetchMyAnalyticsEvents(profileId),
    enabled: Boolean(profileId),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

  const socialSettingsQuery = useQuery({
    queryKey: ["dashboard-social-link-settings", profileId],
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
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {`Live performance for /${profile.username} — your own visits excluded.`}
          </p>
        </div>

        <div
          role="group"
          aria-label="Time range"
          className="inline-flex shrink-0 self-start items-center gap-1 rounded-lg border border-border bg-secondary/60 p-1 sm:self-auto"
        >
          {ANALYTICS_RANGE_OPTIONS.map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(option.value)}
                className={`min-h-10 shrink-0 rounded-sm px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background sm:min-h-9 ${
                  active
                    ? "bg-surface text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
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
          <div className="grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs sm:grid-cols-3 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse">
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
              sublabel={
                (analytics?.socialClickVisitors ?? 0) > 0
                  ? `from ${analytics!.socialClickVisitors.toLocaleString()} ${analytics!.socialClickVisitors === 1 ? "visitor" : "visitors"}`
                  : undefined
              }
              hint="Total taps across your social icons, including platforms you've hidden or removed."
              icon={MousePointerClick}
              loading={loading}
            />
            <AnalyticsMetricCard
              label="Custom Link Clicks"
              value={analytics?.customLinkClicks ?? 0}
              sublabel={
                (analytics?.customLinkClickVisitors ?? 0) > 0
                  ? `from ${analytics!.customLinkClickVisitors.toLocaleString()} ${analytics!.customLinkClickVisitors === 1 ? "visitor" : "visitors"}`
                  : undefined
              }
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
