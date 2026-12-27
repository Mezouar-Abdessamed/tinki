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
  getAvatarUrl,
  getBackgroundUrl,
  getCoverUrl,
  isBackgroundStoragePath,
  profilePageBackgroundStyle,
  profilePageVideoUrl,
  profileUrl,
} from "@/lib/profiles";
import { qrSettingsFromProfile } from "@/lib/qr-settings";
import { fetchCustomLinks } from "@/lib/custom-links";
import { isProfileVerified } from "@/lib/early-supporters";
import { useProfileDecoration } from "@/lib/profile-decorations";
import { fetchSocialLinkSettings } from "@/lib/social-link-settings";
import { registrationEntryPath } from "@/lib/signup-config";
import { useVerifiedBadgeColor } from "@/lib/verified-badge";

export const Route = createFileRoute("/$username")({
  head: ({ params }) => {
    const name = params.username;
    return {
      meta: [
        { title: `@${name} — Tinki` },
        {
          name: "description",
          content: `Find every social account of @${name} in one place, or scan their QR code`,
        },
        { property: "og:title", content: `@${name} — Tinki` },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
        {
          property: "og:description",
          content: `Find every social account of @${name} in one place, or scan their QR code`,
        },
      ],
    };
  },
  component: PublicProfilePage,
});

// Links that can already be shown (presets, external links, links saved before object
// paths existed) paint straight away; our own uploads wait for a signed link instead.
function displayableBackground(value: string | null | undefined): string | null | undefined {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (trimmed === "" || isBackgroundStoragePath(trimmed)) return undefined;
  return trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}

function PublicProfilePage() {
  const { username } = Route.useParams();
  const { user, loading: authLoading } = useAuth();
  const [showQr, setShowQr] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["public-profile", username],
    queryFn: () => fetchProfileByUsername(username),
  });

  const profile = profileQuery.data;

  const customLinksQuery = useQuery({
    queryKey: ["public-custom-links", profile?.id],
    queryFn: () => fetchCustomLinks(profile?.id ?? "", true),
    enabled: Boolean(profile?.id),
  });

  const socialSettingsQuery = useQuery({
    queryKey: ["public-social-link-settings", profile?.id],
    queryFn: () => fetchSocialLinkSettings(profile?.id ?? ""),
    enabled: Boolean(profile?.id),
  });

  const avatarQuery = useQuery({
    queryKey: ["avatar", profile?.avatar_path],
    queryFn: () => getAvatarUrl(profile?.avatar_path),
    enabled: Boolean(profile?.avatar_path),
  });
  const coverQuery = useQuery({
    queryKey: ["cover", profile?.cover_photo_path],
    queryFn: () => getCoverUrl(profile?.cover_photo_path),
    enabled: Boolean(profile?.cover_photo_path),
  });
  const backgroundImageQuery = useQuery({
    queryKey: ["background-image", profile?.page_background_image_url],
    queryFn: () => getBackgroundUrl(profile?.page_background_image_url),
    enabled: Boolean(profile?.page_background_image_url),
    initialData: displayableBackground(profile?.page_background_image_url),
  });
  const backgroundVideoQuery = useQuery({
    queryKey: ["background-video", profile?.page_background_video_url],
    queryFn: () => getBackgroundUrl(profile?.page_background_video_url),
    enabled: Boolean(profile?.page_background_video_url),
    initialData: displayableBackground(profile?.page_background_video_url),
  });
  const decorationQuery = useProfileDecoration(profile?.id);
  const badgeColorQuery = useVerifiedBadgeColor(
    profile && isProfileVerified(profile) ? profile.id : null,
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
  // The page is styled from resolved links only: a stored object path becomes a
  // short-lived signed URL, everything already usable arrives unchanged.
  const pageAppearance = {
    ...profile,
    page_background_image_url: backgroundImageQuery.data ?? null,
    page_background_video_url: backgroundVideoQuery.data ?? null,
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
                    url: avatarQuery.data,
                    fallback: profile.display_name || profile.username,
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>
        )}

        <ProfileCard
          profile={profile}
          avatarUrl={avatarQuery.data}
          coverUrl={coverQuery.data}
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
