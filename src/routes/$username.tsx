import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, EyeOff, QrCode as QrCodeIcon, RefreshCw, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { PageBackgroundVideo } from "@/components/PageBackgroundVideo";
import { PublicProfileSkeleton } from "@/components/PageSkeletons";
import { ProfileCard } from "@/components/ProfileCard";
import { PublicLanguageMenu } from "@/components/PublicLanguageMenu";
import { QrCode } from "@/components/QrCode";
import { ThemeToggle } from "@/components/ThemeToggle";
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
  type PublicPageFooterTone,
  fetchProfileByUsername,
  profilePageBackgroundStyle,
  profilePageVideoUrl,
  profileUrl,
  resolveAvatarUrlSync,
  resolveBackgroundUrlSync,
  resolveCoverUrlSync,
  resolvePublicPageFooterTone,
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
  publicPageStatusQueryKey,
  verifiedBadgeColorQueryKey,
} from "@/lib/profile-query-keys";
import { usePublicPageStatus } from "@/lib/public-page-status";
import {
  DEFAULT_PUBLIC_PAGE_STATUS,
  isPublicPageCurrentlyDisabled,
} from "@/lib/public-page-status-logic";
import { useLanguage } from "@/lib/i18n";

function normalizeRouteUsername(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase() || raw;
}

const PUBLIC_THEME_BUTTON_CLASS =
  "public-layer-3 h-10 w-10 rounded-xl bg-[var(--public-layer-3)]/90 text-foreground backdrop-blur-md hover:bg-[var(--public-layer-3-hover)] dark:bg-[var(--public-layer-3)]/85 dark:text-white dark:hover:bg-[var(--public-layer-3-hover)]";

function PublicTopCornerControls() {
  return (
    <div
      className="absolute end-4 top-4 z-20 flex items-center gap-2"
      data-testid="public-top-controls"
    >
      <PublicLanguageMenu />
      <div data-testid="public-theme-control">
        <ThemeToggle className={PUBLIC_THEME_BUTTON_CLASS} />
      </div>
    </div>
  );
}

function PublicPoweredByLink({ tone = "theme" }: { tone?: PublicPageFooterTone }) {
  const { t } = useLanguage();
  const colorClass =
    tone === "dark-backdrop"
      ? "text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] hover:text-primary"
      : tone === "light-backdrop"
        ? "text-slate-800/85 hover:text-[var(--primary-ink)] dark:hover:text-primary"
        : "text-foreground/80 hover:text-primary dark:text-white/80 dark:hover:text-primary";

  return (
    <div className="flex justify-center pt-1">
      <Link
        to="/"
        data-testid="public-powered-by-link"
        className={`group inline-flex min-h-9 items-center justify-center px-2 py-1 text-xs font-medium transition-colors duration-150 ${colorClass}`}
      >
        <span className="text-center underline-offset-4 group-hover:underline">
          <TinkiInlineText text={t("Powered by Tinki")} />
        </span>
      </Link>
    </div>
  );
}

export const Route = createFileRoute("/$username")({
  loader: async ({ params, context }) => {
    const meta = await fetchPublicProfileOgMeta({ data: { username: params.username } });
    const normalizedUsername = normalizeRouteUsername(params.username);

    if (meta.bundleStatus === "found" && meta.bundle) {
      const { profile, customLinks, socialLinkSettings, decoration, verifiedBadgeColor } =
        meta.bundle;
      const updatedAt = meta.fetchedAt;
      const isBundleDisabled = isPublicPageCurrentlyDisabled(meta.bundle.publicPageStatus);
      context.queryClient.setQueryData(["public-profile", normalizedUsername], profile, {
        updatedAt,
      });
      if (!isBundleDisabled) {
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
      }
      if (meta.bundle.publicPageStatus) {
        context.queryClient.setQueryData(
          publicPageStatusQueryKey(profile.id),
          meta.bundle.publicPageStatus,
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
    const isDisabledInHead = isPublicPageCurrentlyDisabled(
      loaderData?.bundle?.publicPageStatus ?? DEFAULT_PUBLIC_PAGE_STATUS,
    );
    const profileFontHref = isDisabledInHead
      ? null
      : buildProfileFontStylesheetUrl([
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
  const { t } = useLanguage();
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
  const bundleWasDisabled = isPublicPageCurrentlyDisabled(matchingBundle?.publicPageStatus);
  const enabledInitialBundle = matchingBundle && !bundleWasDisabled ? matchingBundle : null;

  const pageStatusQuery = usePublicPageStatus(profile?.id, {
    ...(matchingBundle?.publicPageStatus
      ? {
          initialData: matchingBundle.publicPageStatus,
          initialDataUpdatedAt: bundleUpdatedAt,
        }
      : {}),
    staleTime: 0,
  });
  const isPageDisabled = pageStatusQuery.isDisabled;

  const customLinksQuery = useQuery({
    queryKey: ["public-custom-links", profile?.id],
    queryFn: () => fetchCustomLinks(profile?.id ?? "", true),
    enabled: Boolean(profile?.id) && !isPageDisabled,
    ...(enabledInitialBundle
      ? { initialData: enabledInitialBundle.customLinks, initialDataUpdatedAt: bundleUpdatedAt }
      : {}),
  });

  const socialSettingsQuery = useQuery({
    queryKey: ["public-social-link-settings", profile?.id],
    queryFn: () => fetchSocialLinkSettings(profile?.id ?? ""),
    enabled: Boolean(profile?.id) && !isPageDisabled,
    ...(enabledInitialBundle
      ? {
          initialData: enabledInitialBundle.socialLinkSettings,
          initialDataUpdatedAt: bundleUpdatedAt,
        }
      : {}),
  });

  const decorationQuery = useProfileDecoration(
    profile?.id && !isPageDisabled ? profile.id : undefined,
    enabledInitialBundle
      ? { initialData: enabledInitialBundle.decoration, initialDataUpdatedAt: bundleUpdatedAt }
      : undefined,
  );
  const badgeColorQuery = useVerifiedBadgeColor(
    profile && !isPageDisabled && isProfileVerified(profile) ? profile.id : null,
    enabledInitialBundle
      ? {
          initialData: enabledInitialBundle.verifiedBadgeColor,
          initialDataUpdatedAt: bundleUpdatedAt,
        }
      : undefined,
  );

  // Refresh profile and page content automatically the instant a paused page turns back on.
  const prevDisabledRef = useRef(isPageDisabled);
  const refetchProfile = profileQuery.refetch;
  const refetchCustomLinks = customLinksQuery.refetch;
  const refetchSocialSettings = socialSettingsQuery.refetch;
  const refetchDecoration = decorationQuery.refetch;
  const refetchBadgeColor = badgeColorQuery.refetch;
  const shouldFetchBadgeColor = Boolean(profile && isProfileVerified(profile));

  useEffect(() => {
    const wasDisabled = prevDisabledRef.current;
    prevDisabledRef.current = isPageDisabled;
    if (wasDisabled && !isPageDisabled && profile?.id) {
      void refetchProfile();
      void refetchCustomLinks();
      void refetchSocialSettings();
      void refetchDecoration();
      if (shouldFetchBadgeColor) {
        void refetchBadgeColor();
      }
    }
  }, [
    isPageDisabled,
    profile?.id,
    refetchBadgeColor,
    refetchCustomLinks,
    refetchDecoration,
    refetchProfile,
    refetchSocialSettings,
    shouldFetchBadgeColor,
  ]);

  // Keep the browser tab title synchronized when status flips live.
  useEffect(() => {
    if (typeof document === "undefined" || !profile) return;
    document.title = isPageDisabled
      ? "Page unavailable — Tinki"
      : `${profile.display_name || profile.username} (@${profile.username}) — Tinki`;
  }, [isPageDisabled, profile]);

  // The owner viewing their own page is never counted (the database rejects it too).
  // Clicks are also blocked until we know who is signed in, so an owner whose
  // session is still loading is never mistaken for an anonymous visitor.
  const isOwner = authLoading || Boolean(profile && user && profile.id === user.id);
  const isSignedInOwner = Boolean(!authLoading && profile && user && profile.id === user.id);
  const profileId = profile?.id;
  const userId = user?.id;

  useEffect(() => {
    if (!profileId || authLoading || isPageDisabled) return;
    if (userId && userId === profileId) {
      markOwnerBrowser(profileId);
    }
    void trackProfileView(profileId, isOwner);
  }, [profileId, userId, isOwner, authLoading, isPageDisabled]);

  const isLoadingReenabledContent =
    Boolean(profile) &&
    !isPageDisabled &&
    (customLinksQuery.isLoading || socialSettingsQuery.isLoading);

  if (profileQuery.isLoading || isLoadingReenabledContent) {
    return <PublicProfileSkeleton />;
  }

  if (profileQuery.isError) {
    return (
      <main className="public-shell relative flex min-h-dvh flex-col items-center justify-center px-6 pb-10 pt-20 sm:py-16">
        <PublicTopCornerControls />
        <div className="w-full max-w-md space-y-4">
          <div
            className="public-card public-layer-2 tactile-card w-full p-5 text-start sm:p-7"
            role="alert"
          >
            <h1 className="font-display text-2xl font-semibold text-foreground">
              This page couldn't load
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              We couldn't reach this profile right now. Please try again shortly
            </p>
            <div className="mt-6">
              <Button className="rounded-lg" onClick={() => void profileQuery.refetch()}>
                <RefreshCw className="me-2 h-4 w-4" /> Try again
              </Button>
            </div>
          </div>
          <PublicPoweredByLink />
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="public-shell relative flex min-h-dvh flex-col items-center justify-center px-6 pb-10 pt-20 sm:py-16">
        <PublicTopCornerControls />
        <div className="w-full max-w-md space-y-4">
          <div className="public-card public-layer-2 tactile-card w-full p-5 sm:p-7">
            <p className="font-display text-5xl font-bold tracking-tight text-foreground">404</p>
            <h1 className="mt-4 font-display text-xl font-semibold text-foreground">
              No page here
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {`Nobody has claimed /${username} yet. It could be yours`}
            </p>
            <div className="mt-6">
              <Button asChild className="rounded-lg">
                <Link to={registrationEntryPath()}>Create your page</Link>
              </Button>
            </div>
          </div>
          <PublicPoweredByLink />
        </div>
      </main>
    );
  }

  if (isPageDisabled) {
    return (
      <main className="public-shell relative flex min-h-dvh flex-col items-center justify-center px-6 pb-10 pt-20 sm:py-16">
        <PublicTopCornerControls />
        <div className="w-full max-w-md space-y-4">
          <div
            data-testid="public-page-disabled"
            className="public-card public-layer-2 tactile-card w-full p-5 sm:p-7"
          >
            <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <EyeOff className="size-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-xl font-semibold text-foreground">
              {t("This page is currently unavailable")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t("The owner has temporarily disabled this page. Please check back later.")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {isSignedInOwner ? (
                <Button asChild className="rounded-lg">
                  <Link to="/dashboard/settings">
                    <Settings className="me-2 size-4" aria-hidden="true" />
                    {t("Manage in Settings")}
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="outline" className="rounded-lg">
                  <Link to="/">{t("Go to Tinki")}</Link>
                </Button>
              )}
            </div>
          </div>
          <PublicPoweredByLink />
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
      className="public-shell relative flex min-h-dvh flex-col items-center justify-center overflow-x-clip px-4 pb-10 pt-20 sm:py-16"
      style={pageBackground}
    >
      {pageVideo ? <PageBackgroundVideo src={pageVideo} /> : null}
      <PublicTopCornerControls />

      <div className="page-transition relative z-10 w-full max-w-md">
        {profile.show_qr_button !== false && (
          <Dialog open={showQr} onOpenChange={setShowQr}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Show QR code"
                className="public-layer-3 absolute start-3 top-3 z-20 rounded-full bg-[var(--public-layer-3)]/95 text-foreground backdrop-blur-md hover:bg-[var(--public-layer-3-hover)] dark:bg-[var(--public-layer-3)]/90 dark:text-white dark:hover:bg-[var(--public-layer-3-hover)]"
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
          tilt
        />

        <footer data-testid="public-page-footer" className="mt-5 w-full space-y-3">
          <Link
            to={registrationEntryPath()}
            className="public-layer-3 group flex min-h-12 w-full items-center justify-center gap-3 rounded-2xl bg-[var(--public-layer-3)]/95 px-6 py-3 text-center text-sm font-medium text-foreground backdrop-blur-md transition-[transform,background-color,box-shadow] duration-150 hover:bg-[var(--public-layer-3-hover)] active:scale-[0.99] dark:bg-[var(--public-layer-3)]/90 dark:text-white dark:hover:bg-[var(--public-layer-3-hover)]"
          >
            <span className="min-w-0 leading-snug">
              <TinkiInlineText text={t("Create your Tinki page")} />
            </span>
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px rtl:group-hover:-translate-x-px"
              aria-hidden="true"
            >
              <ArrowUpRight className="size-4 rtl:-scale-x-100" />
            </span>
          </Link>

          <PublicPoweredByLink tone={resolvePublicPageFooterTone(pageAppearance)} />
        </footer>
      </div>
    </main>
  );
}
