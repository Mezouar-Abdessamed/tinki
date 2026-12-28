import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { isProfileVerified } from "@/lib/early-supporters";
import { computeOgPreviewVersion } from "@/lib/og-image-logic";
import { appendProfileVersion, profileUrl, type Profile } from "@/lib/profiles";
import { fetchSocialLinkSettings } from "@/lib/social-link-settings";
import { useVerifiedBadgeColor } from "@/lib/verified-badge";

/**
 * Returns the clean display/QR profile URL alongside a versioned share URL
 * (`?v=<number>`) whose version changes only when link-preview fields change.
 */
export function useProfileShareUrl(profile: Profile | null | undefined) {
  const profileId = profile?.id ?? "";
  const verified = profile ? isProfileVerified(profile) : false;

  const socialSettingsQuery = useQuery({
    queryKey: ["social-link-settings", profileId],
    queryFn: () => fetchSocialLinkSettings(profileId),
    enabled: Boolean(profileId),
  });

  const badgeColorQuery = useVerifiedBadgeColor(verified && profileId ? profileId : null);

  const url = profile ? profileUrl(profile.username) : "";
  const version = useMemo(() => {
    if (!profile) return null;
    return computeOgPreviewVersion({
      ...profile,
      verified,
      verified_badge_color: badgeColorQuery.data ?? null,
      social_link_settings: socialSettingsQuery.data ?? null,
    });
  }, [profile, verified, badgeColorQuery.data, socialSettingsQuery.data]);

  const shareUrl = url ? appendProfileVersion(url, version) : "";

  return {
    url,
    shareUrl,
    version,
  };
}
