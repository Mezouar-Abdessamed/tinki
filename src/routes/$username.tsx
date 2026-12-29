import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, QrCode as QrCodeIcon, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { PageBackgroundVideo } from "@/components/PageBackgroundVideo";
import { ProfileCard } from "@/components/ProfileCard";
import { QrCode } from "@/components/QrCode";
import { TinkiInlineText } from "@/components/TinkiBrand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  markOwnerBrowser,
  trackCustomLinkClick,
  trackProfileView,
  trackSocialClick,
} from "@/lib/analytics";
import { useAuth } from "@/lib/auth";
import {
  fetchProfileByUsername,
  profilePageBackgroundStyle,
  profilePageVideoUrl,
  profileUrl,
  resolveAvatarUrlSync,
  resolveBackgroundUrlSync,
  resolveCoverUrlSync,
} from "@/lib/profiles";
import { qrSettingsFromProfile } from "@/lib/qr-settings";
import { fetchCustomLinks } from "@/lib/custom-links";
import { isProfileVerified } from "@/lib/early-supporters";
import { useProfileDecoration } from "@/lib/profile-decorations";
import { fetchSocialLinkSettings } from "@/lib/social-link-settings";
import { registrationEntryPath } from "@/lib/signup-config";
import { useVerifiedBadgeColor } from "@/lib/verified-badge";
import { fetchPublicProfileOgMeta } from "@/lib/og-meta";
import { buildProfileFontStylesheetUrl } from "@/lib/font-loading";
import {
  DEFAULT_PUBLIC_APP_ORIGIN,
  profileDecorationQueryKey,
  verifiedBadgeColorQueryKey,
} from "@/lib/profile-query-keys";

function normalizeRouteUsername(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase() || raw;
}

export const Route = createFileRoute("/$username")({
  loader: async ({ params, context }) => {
    const meta = await fetchPublicProfileOgMeta({ data: { username: params.username } });
    const normalizedUsername = normalizeRouteUsername(params.username);

    if (meta.bundleStatus === "found" && meta.bundle) {
      const { profile, customLinks, socialLinkSettings, decoration, verifiedBadgeColor } =
        meta.bundle;
      const updatedAt = meta.fetchedAt;
      context.queryClient.setQueryData(["public-profile", normalizedUsername], profile, {
        updatedAt,
      });
      context.queryClient.setQueryData(["public-custom-links", profile.id], customLinks, {
        updatedAt,
      });
      context.queryClient.setQueryData(
        ["public-social-link-settings", profile.id],
        socialLinkSettings,
        { updatedAt },
      );
      context.queryClient.setQueryData(profileDecorationQueryKey(profile.id), decoration, {
        updatedAt,
      });
      if (profile.verified) {
        context.queryClient.setQueryData(
          verifiedBadgeColorQueryKey(profile.id),
          verifiedBadgeColor,
          { updatedAt },
        );
      }
    } else if (meta.bundleStatus === "not_found") {
      context.queryClient.setQueryData(["public-profile", normalizedUsername], null, {
        updatedAt: meta.fetchedAt,
      });
    }

    return meta;
  },
  head: ({ params, loaderData }) => {
    const cleanName = params.username.trim().replace(/^@/, "");
    const title = loaderData?.title ?? `@${cleanName} — Tinki`;
    const description =
      loaderData?.description ??
      `Find every social account of @${cleanName} in one place, or scan their QR code.`;
    const canonicalUrl =
      loaderData?.canonicalUrl ?? `${DEFAULT_PUBLIC_APP_ORIGIN}/${encodeURIComponent(cleanName)}`;
    const ogImageUrl =
      loaderData?.ogImageUrl ??
      `${DEFAULT_PUBLIC_APP_ORIGIN}/api/og/${encodeURIComponent(cleanName.toLowerCase())}.jpg`;
    const imageAlt = loaderData?.imageAlt ?? `Tinki profile card for @${cleanName}`;
    const profileFontHref = buildProfileFontStylesheetUrl([
      loaderData?.bundle?.profile.name_font_family,
      loaderData?.bundle?.profile.bio_font_family,
    ]);

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:site_name", content: "Tinki" },
        { property: "og:type", content: "profile" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: ogImageUrl },
        { property: "og:image:secure_url", content: ogImageUrl },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: imageAlt },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: ogImageUrl },
        { name: "twitter:image:width", content: "1200" },
        { name: "twitter:image:height", content: "630" },
        { name: "twitter:image:alt", content: imageAlt },
      ],
      links: [
        { rel: "canonical", href: canonicalUrl },
        ...(profileFontHref ? [{ rel: "stylesheet", href: profileFontHref }] : []),
      ],
    };
  },
  component: PublicProfilePage,
});

function PublicProfilePage() {
  const { username } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const { user, loading: authLoading } = useAuth();
  const [showQr, setShowQr] = useState(false);

  const normalizedUsername = normalizeRouteUsername(username);
  const serverBundle = loaderData?.bundleStatus === "found" ? loaderData.bundle : null;
  const bundleUpdatedAt = loaderData?.fetchedAt;

  const profileQuery = useQuery({
    queryKey: ["public-profile", normalizedUsername],
    queryFn: () => fetchProfileByUsername(username),
    initialData:
      loaderData?.bundleStatus === "found" && loaderData.bundle
        ? loaderData.bundle.profile
        : loaderData?.bundleStatus === "not_found"
          ? null
          : undefined,
    initialDataUpdatedAt:
      loaderData?.bundleStatus === "found" || loaderData?.bundleStatus === "not_found"
        ? bundleUpdatedAt
        : undefined,
  });

  const profile = profileQuery.data;
  const matchingBundle =
    serverBundle && profile?.id === serverBundle.profile.id ? serverBundle : null;

  const customLinksQuery = useQuery({
    queryKey: ["public-custom-links", profile?.id],
    queryFn: () => fetchCustomLinks(profile?.id ?? "", true),
    enabled: Boolean(profile?.id),
    ...(matchingBundle
      ? { initialData: matchingBundle.customLinks, initialDataUpdatedAt: bundleUpdatedAt }
      : {}),
  });

  const socialSettingsQuery = useQuery({
    queryKey: ["public-social-link-settings", profile?.id],
    queryFn: () => fetchSocialLinkSettings(profile?.id ?? ""),
    enabled: Boolean(profile?.id),
    ...(matchingBundle
      ? { initialData: matchingBundle.socialLinkSettings, initialDataUpdatedAt: bundleUpdatedAt }
      : {}),
  });

  const decorationQuery = useProfileDecoration(
    profile?.id,
    matchingBundle
      ? { initialData: matchingBundle.decoration, initialDataUpdatedAt: bundleUpdatedAt }
      : undefined,
  );
  const badgeColorQuery = useVerifiedBadgeColor(
    profile && isProfileVerified(profile) ? profile.id : null,
    matchingBundle
      ? { initialData: matchingBundle.verifiedBadgeColor, initialDataUpdatedAt: bundleUpdatedAt }
      : undefined,
  );

  // The owner viewing their own page is never counted (the database rejects it too).
  // Clicks are also blocked until we know who is signed in, so an owner whose
  // session is still loading is never mistaken for an anonymous visitor.
  const isOwner = authLoading || Boolean(profile && user && profile.id === user.id);
  const profileId = profile?.id;
  const userId = user?.id;

  useEffect(() => {
    if (!profileId || authLoading) return;
    if (userId && userId === profileId) {
      markOwnerBrowser(profileId);
    }
    void trackProfileView(profileId, isOwner);
  }, [profileId, userId, isOwner, authLoading]);

  if (profileQuery.isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </main>
    );
  }

  if (profileQuery.isError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
        <div
          className="tactile-card w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-start shadow-sm"
          role="alert"
        >
          <h1 className="font-display text-2xl font-semibold text-foreground">
            This page couldn't load
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            We couldn't reach this profile right now. Please try again shortly
          </p>
          <div className="mt-7 border-t border-border pt-6">
            <Button onClick={() => void profileQuery.refetch()}>
              <RefreshCw className="me-2 h-4 w-4" /> Try again
            </Button>
          </div>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
        <div className="tactile-card w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm sm:p-10">
          <p className="font-display text-5xl font-bold tracking-tight text-foreground">404</p>
          <h1 className="mt-4 font-display text-xl font-semibold text-foreground">No page here</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {`Nobody has claimed /${username} yet. It could be yours`}
          </p>
          <div className="mt-7 border-t border-border pt-6">
            <Button asChild>
              <Link to={registrationEntryPath()}>Create your page</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const url = profileUrl(profile.username);
  const avatarUrl = resolveAvatarUrlSync(profile.avatar_path);
  const coverUrl = resolveCoverUrlSync(profile.cover_photo_path);
  // The page is styled from resolved links only: a stored object path becomes a
  // short-lived signed URL, everything already usable arrives unchanged.
  const pageAppearance = {
    ...profile,
    page_background_image_url: resolveBackgroundUrlSync(profile.page_background_image_url),
    page_background_video_url: resolveBackgroundUrlSync(profile.page_background_video_url),
  };
  const pageBackground = profilePageBackgroundStyle(pageAppearance);
  const pageVideo = profilePageVideoUrl(pageAppearance);

  return (
    <main
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-10 sm:py-14"
      style={pageBackground}
    >
      {pageVideo ? <PageBackgroundVideo src={pageVideo} /> : null}

      <div className="relative z-10 w-full max-w-md">
        {profile.show_qr_button !== false && (
          <Dialog open={showQr} onOpenChange={setShowQr}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Show QR code"
                className="absolute start-3 top-3 z-20 border-white/30 bg-surface/92 text-foreground shadow-md backdrop-blur-md hover:border-primary/45 hover:bg-surface dark:border-white/15 dark:bg-slate-900/85 dark:text-white dark:hover:bg-slate-900"
              >
                <QrCodeIcon className="h-4.5 w-4.5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="flex w-[calc(100vw-2rem)] max-w-xs flex-col items-center gap-4">
              <div className="max-w-full overflow-hidden">
                <QrCode
                  value={url}
                  username={profile.username}
                  size={200}
                  settings={qrSettingsFromProfile(profile)}
                  avatar={{
                    url: avatarUrl,
                    fallback: profile.display_name || profile.username,
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>
        )}

        <ProfileCard
          profile={profile}
          avatarUrl={avatarUrl}
          coverUrl={coverUrl}
          customLinks={customLinksQuery.data ?? []}
          socialLinkSettings={socialSettingsQuery.data ?? []}
          patternIconId={decorationQuery.data?.iconId}
          patternIconColor={decorationQuery.data?.iconColor}
          verifiedBadgeColor={badgeColorQuery.data}
          onSocialClick={(platform) => trackSocialClick(profile.id, platform, isOwner)}
          onCustomLinkClick={(linkId) => trackCustomLinkClick(profile.id, linkId, isOwner)}
        />

        <div className="mt-7 flex flex-col items-center gap-3">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-auto min-h-10 max-w-full whitespace-normal rounded-xl border-border/80 bg-surface/92 px-4 py-2 text-foreground shadow-sm backdrop-blur-md hover:bg-surface dark:border-white/15 dark:bg-slate-900/85 dark:text-white dark:hover:bg-slate-900"
          >
            <Link to={registrationEntryPath()}>
              <span>
                <TinkiInlineText text="Create your Tinki page" />
              </span>
              <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" />
            </Link>
          </Button>
          <Link
            to="/"
            className="rounded-md border border-border/60 bg-surface/85 px-2.5 py-1 text-xs font-medium text-foreground/85 shadow-2xs backdrop-blur-md transition-colors hover:text-primary"
          >
            <TinkiInlineText text="Powered by Tinki" />
          </Link>
        </div>
      </div>
    </main>
  );
}
