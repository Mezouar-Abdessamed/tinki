import { Pattern } from "@/components/ProfileArtwork";
import { preferences } from "@/lib/personalization";
import { useQuery } from "@tanstack/react-query";

import { PageBackgroundVideo } from "@/components/PageBackgroundVideo";
import { ProfileCard, type ProfileCardData } from "@/components/ProfileCard";
import { fetchCustomLinks } from "@/lib/custom-links";
import { fetchSocialLinkSettings } from "@/lib/social-link-settings";
import {
  getBackgroundUrl,
  isBackgroundStoragePath,
  getCoverUrl,
  profilePageBackgroundStyle,
  profilePageVideoUrl,
} from "@/lib/profiles";
import { cn } from "@/lib/utils";

/** Shared live preview with optional dashboard actions and staged cover edits. */
export function ProfilePreview({
  profile,
  avatarUrl,
  coverOverride,
  owner = false,
  fullPage = false,
  backgroundOnly = false,
  className,
}: {
  profile: ProfileCardData & { id: string };
  avatarUrl?: string | null | undefined;
  coverOverride?: string | null;
  owner?: boolean;
  fullPage?: boolean;
  backgroundOnly?: boolean;
  className?: string;
}) {
  const customLinksQuery = useQuery({
    queryKey: ["public-custom-links", profile.id],
    queryFn: () => fetchCustomLinks(profile.id, true),
  });
  const socialSettingsQuery = useQuery({
    queryKey: ["social-link-settings", profile.id],
    queryFn: () => fetchSocialLinkSettings(profile.id),
  });
  const coverQuery = useQuery({
    queryKey: ["cover", profile.cover_photo_path],
    queryFn: () => getCoverUrl(profile.cover_photo_path),
    enabled: Boolean(profile.cover_photo_path),
  });

  const raw =
    profile.page_background_media_type === "video"
      ? profile.page_background_video_url
      : profile.page_background_image_url;
  const media = useQuery({
    queryKey: ["preview-background", raw],
    queryFn: () => getBackgroundUrl(raw),
    enabled: !owner && !!raw && isBackgroundStoragePath(raw),
  });
  const appearance =
    raw && isBackgroundStoragePath(raw)
      ? {
          ...profile,
          [profile.page_background_media_type === "video"
            ? "page_background_video_url"
            : "page_background_image_url"]: media.data ?? null,
        }
      : profile;
  if (owner)
    return (
      <ProfileCard
        layout="owner"
        profile={profile}
        avatarUrl={avatarUrl}
        coverUrl={coverOverride === undefined ? coverQuery.data : coverOverride}
        customLinks={customLinksQuery.data ?? []}
        socialLinkSettings={socialSettingsQuery.data ?? []}
        hideSocialLinks={!socialSettingsQuery.data}
      />
    );
  const background = profilePageBackgroundStyle(appearance);
  const video = profilePageVideoUrl(appearance);

  return (
    <div
      data-profile-scope=""
      data-profile-preview={fullPage ? "page" : "compact"}
      className={cn(
        fullPage
          ? "profile-page-preview relative flex min-h-[480px] flex-col items-center justify-center overflow-hidden bg-background px-4 py-10 sm:min-h-[640px] sm:py-12 lg:min-h-[720px]"
          : "relative overflow-hidden rounded-xl border border-border p-4 sm:p-8",
        className,
      )}
      style={
        background
          ? { ...background, ...(fullPage ? { backgroundAttachment: "scroll" } : {}) }
          : undefined
      }
    >
      {video ? <PageBackgroundVideo src={video} /> : null}
      <Pattern page value={preferences(profile.personalization)} />
      <div
        className={cn(
          "relative z-10 mx-auto w-full max-w-[1344px]",
          fullPage && "profile-page-preview-card",
          backgroundOnly && "pointer-events-none opacity-0",
        )}
        aria-hidden={backgroundOnly || undefined}
        inert={backgroundOnly || undefined}
      >
        <ProfileCard
          layout="visitor"
          profile={profile}
          avatarUrl={avatarUrl}
          coverUrl={coverOverride === undefined ? coverQuery.data : coverOverride}
          customLinks={customLinksQuery.data ?? []}
          socialLinkSettings={socialSettingsQuery.data ?? []}
          hideSocialLinks={!socialSettingsQuery.data}
          compact={!fullPage}
        />
      </div>
    </div>
  );
}
