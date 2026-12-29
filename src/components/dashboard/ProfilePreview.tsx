import { useQuery } from "@tanstack/react-query";

import { PageBackgroundVideo } from "@/components/PageBackgroundVideo";
import { ProfileCard, type ProfileCardData } from "@/components/ProfileCard";
import { fetchCustomLinks, type CustomLink } from "@/lib/custom-links";
import { isProfileVerified } from "@/lib/early-supporters";
import { useProfileDecoration } from "@/lib/profile-decorations";
import { fetchSocialLinkSettings } from "@/lib/social-link-settings";
import { getCoverUrl, profilePageBackgroundStyle, profilePageVideoUrl } from "@/lib/profiles";
import { useVerifiedBadgeColor } from "@/lib/verified-badge";
import { cn } from "@/lib/utils";

const PREVIEW_QUERY_STALE_MS = 5 * 60_000;

function selectEnabledCustomLinks(links: CustomLink[]): CustomLink[] {
  return links.filter((link) => link.enabled);
}

/**
 * Read-only rendering of the public profile, exactly as visitors see it.
 * Social icons stay clickable, but nothing here is editable.
 */
export function ProfilePreview({
  profile,
  avatarUrl,
  fullPage = false,
  backgroundOnly = false,
  patternIconId,
  patternIconColor,
  verifiedBadgeColor,
  className,
}: {
  profile: ProfileCardData & { id: string };
  avatarUrl?: string | null | undefined;
  fullPage?: boolean;
  backgroundOnly?: boolean;
  patternIconId?: string | null | undefined;
  patternIconColor?: string | null | undefined;
  verifiedBadgeColor?: string | null | undefined;
  className?: string;
}) {
  const customLinksQuery = useQuery({
    queryKey: ["custom-links", profile.id],
    queryFn: () => fetchCustomLinks(profile.id, false),
    select: selectEnabledCustomLinks,
    staleTime: PREVIEW_QUERY_STALE_MS,
  });
  const socialSettingsQuery = useQuery({
    queryKey: ["social-link-settings", profile.id],
    queryFn: () => fetchSocialLinkSettings(profile.id),
    staleTime: PREVIEW_QUERY_STALE_MS,
  });
  const coverQuery = useQuery({
    queryKey: ["cover", profile.cover_photo_path],
    queryFn: () => getCoverUrl(profile.cover_photo_path),
    enabled: Boolean(profile.cover_photo_path),
    staleTime: PREVIEW_QUERY_STALE_MS,
  });
  const decorationQuery = useProfileDecoration(patternIconId === undefined ? profile.id : null);
  const badgeColorQuery = useVerifiedBadgeColor(
    verifiedBadgeColor === undefined && isProfileVerified(profile) ? profile.id : null,
  );
  const resolvedPatternIconId =
    patternIconId !== undefined ? patternIconId : decorationQuery.data?.iconId;
  const resolvedPatternIconColor =
    patternIconId !== undefined ? patternIconColor : decorationQuery.data?.iconColor;
  const resolvedVerifiedBadgeColor =
    verifiedBadgeColor !== undefined ? verifiedBadgeColor : badgeColorQuery.data;

  const background = profilePageBackgroundStyle(profile);
  const video = profilePageVideoUrl(profile);

  return (
    <div
      data-profile-preview={fullPage ? "page" : "compact"}
      className={cn(
        fullPage
          ? "profile-page-preview relative flex min-h-[480px] flex-col items-center justify-center overflow-hidden bg-background px-4 py-10 sm:min-h-[640px] sm:px-10 sm:py-16 lg:min-h-[720px] lg:px-12 lg:py-20"
          : "relative overflow-hidden rounded-xl border border-border p-4 sm:p-8",
        className,
      )}
      style={
        background
          ? fullPage && background.backgroundAttachment
            ? { ...background, backgroundAttachment: "scroll" }
            : background
          : undefined
      }
    >
      {video ? <PageBackgroundVideo src={video} /> : null}
      <div
        data-preview-card="true"
        className={cn(
          "relative z-10 mx-auto w-full max-w-md",
          fullPage && "profile-page-preview-card",
          backgroundOnly && "pointer-events-none opacity-0",
        )}
        aria-hidden={backgroundOnly || undefined}
        inert={backgroundOnly || undefined}
      >
        <ProfileCard
          profile={profile}
          avatarUrl={avatarUrl}
          coverUrl={coverQuery.data}
          customLinks={customLinksQuery.data ?? []}
          socialLinkSettings={socialSettingsQuery.data ?? []}
          patternIconId={resolvedPatternIconId}
          patternIconColor={resolvedPatternIconColor}
          verifiedBadgeColor={resolvedVerifiedBadgeColor}
          compact={!fullPage}
          tilt
        />
      </div>
    </div>
  );
}
