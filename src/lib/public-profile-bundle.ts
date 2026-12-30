import type { AppTableRow } from "@/lib/database-types";
import { isProfileVerified } from "@/lib/early-supporters";
import { PROFILE_DEFAULTS } from "@/lib/firestore-payloads";
import {
  computeOgPreviewVersion,
  normalizeOgUsername,
  OG_RENDER_VERSION,
  truncateOgText,
} from "@/lib/og-image-logic";
import { DEFAULT_PUBLIC_APP_ORIGIN, resolvePublicAppOrigin, type Profile } from "@/lib/profiles";
import {
  DEFAULT_PUBLIC_PAGE_STATUS,
  isPublicPageCurrentlyDisabled,
  type PublicPageStatus,
} from "@/lib/public-page-status-logic";
import type { SocialLinkSetting } from "@/lib/social-link-settings";

export interface PublicProfileDecoration {
  iconId: string | null;
  iconColor: string | null;
}

export interface PublicProfileBundle {
  profile: Profile & { verified: boolean };
  customLinks: AppTableRow<"custom_links">[];
  socialLinkSettings: SocialLinkSetting[];
  decoration: PublicProfileDecoration;
  verifiedBadgeColor: string | null;
  publicPageStatus?: PublicPageStatus;
}

export type PublicProfileBundleStatus = "found" | "not_found" | "error";

export interface PublicProfileOgMeta {
  username: string;
  title: string;
  description: string;
  canonicalUrl: string;
  ogImageUrl: string;
  imageAlt: string;
  bundleStatus: PublicProfileBundleStatus;
  fetchedAt: number;
  bundle: PublicProfileBundle | null;
}

export function normalizeRestProfileRecord(
  profileId: string,
  data: Record<string, unknown>,
): Profile & { verified: boolean } {
  const username = String(data["username"] ?? "");
  const fallbackIso = new Date().toISOString();
  const createdAt =
    typeof data["created_at"] === "string" && data["created_at"].trim()
      ? data["created_at"]
      : fallbackIso;
  const updatedAt =
    typeof data["updated_at"] === "string" && data["updated_at"].trim()
      ? data["updated_at"]
      : createdAt;

  return {
    ...PROFILE_DEFAULTS,
    ...(data as Partial<Profile & { verified: boolean }>),
    id: profileId,
    username,
    verified: isProfileVerified({
      username,
      verified: Boolean(data["verified"]),
      created_at: createdAt,
    }),
    created_at: createdAt,
    updated_at: updatedAt,
  };
}

export function normalizeRestCustomLinkRecord(
  id: string,
  data: Record<string, unknown>,
): AppTableRow<"custom_links"> {
  const fallbackIso = new Date().toISOString();
  const createdAt =
    typeof data["created_at"] === "string" && data["created_at"].trim()
      ? data["created_at"]
      : fallbackIso;
  const updatedAt =
    typeof data["updated_at"] === "string" && data["updated_at"].trim()
      ? data["updated_at"]
      : createdAt;

  return {
    id,
    profile_id: String(data["profile_id"] ?? ""),
    name: String(data["name"] ?? ""),
    url: String(data["url"] ?? ""),
    icon: String(data["icon"] ?? "globe"),
    enabled: Boolean(data["enabled"] ?? true),
    position:
      typeof data["position"] === "number" ? data["position"] : Number(data["position"] ?? 0) || 0,
    link_type: String(data["link_type"] ?? "link"),
    created_at: createdAt,
    updated_at: updatedAt,
  };
}

export function buildFallbackPublicProfileMeta(
  username: string,
  origin = DEFAULT_PUBLIC_APP_ORIGIN,
  bundleStatus: Exclude<PublicProfileBundleStatus, "found"> = "not_found",
  fetchedAt = Date.now(),
): PublicProfileOgMeta {
  const clean = normalizeOgUsername(username) ?? username.trim().replace(/^@/, "").toLowerCase();
  const safeSlug = encodeURIComponent(clean || "tinki");
  const title = clean ? `@${clean} — Tinki` : "Tinki — Every social link, one personal page";
  const description = clean
    ? `Find every social account of @${clean} in one place, or scan their QR code.`
    : "One memorable link and custom QR code for everywhere you show up online.";
  const publicOrigin = resolvePublicAppOrigin(origin);
  return {
    username: clean,
    title,
    description,
    canonicalUrl: `${publicOrigin}/${encodeURIComponent(clean)}`,
    ogImageUrl: `${publicOrigin}/api/og/${safeSlug}.jpg?v=${OG_RENDER_VERSION}`,
    imageAlt: clean ? `Tinki profile card for @${clean}` : "Tinki link preview card",
    bundleStatus,
    fetchedAt,
    bundle: null,
  };
}

export function buildLoadedPublicProfileMeta(
  bundle: PublicProfileBundle,
  rawSocialSettings: ReadonlyArray<{ platform: string; enabled?: boolean; position?: number }>,
  requestOrigin: string,
  fetchedAt = Date.now(),
): PublicProfileOgMeta {
  const { profile, verifiedBadgeColor } = bundle;
  const publicPageStatus = bundle.publicPageStatus ?? DEFAULT_PUBLIC_PAGE_STATUS;
  const publicOrigin = resolvePublicAppOrigin(requestOrigin);

  if (isPublicPageCurrentlyDisabled(publicPageStatus, fetchedAt)) {
    return {
      username: profile.username,
      title: "Page unavailable — Tinki",
      description: "This Tinki page is currently unavailable.",
      canonicalUrl: `${publicOrigin}/${encodeURIComponent(profile.username)}`,
      ogImageUrl: `${publicOrigin}/api/og/tinki.jpg?v=${OG_RENDER_VERSION}`,
      imageAlt: "Tinki link preview card",
      bundleStatus: "found",
      fetchedAt,
      bundle: {
        ...bundle,
        customLinks: [],
        socialLinkSettings: [],
        decoration: { iconId: null, iconColor: null },
        verifiedBadgeColor: null,
        publicPageStatus,
      },
    };
  }

  const displayName = profile.display_name?.trim();
  const title = displayName
    ? `${displayName} (@${profile.username}) — Tinki`
    : `@${profile.username} — Tinki`;
  const rawBio = profile.bio?.trim();
  const description = rawBio
    ? truncateOgText(rawBio, 160)
    : `Find every social account of @${profile.username} in one place, or scan their QR code.`;
  const previewVersion = computeOgPreviewVersion({
    ...(profile as unknown as Record<string, unknown>),
    verified: Boolean(profile.verified),
    verified_badge_color: verifiedBadgeColor,
    social_link_settings: rawSocialSettings,
  });
  const publicOriginResolved = resolvePublicAppOrigin(requestOrigin);

  return {
    username: profile.username,
    title,
    description,
    canonicalUrl: `${publicOriginResolved}/${encodeURIComponent(profile.username)}`,
    ogImageUrl: `${publicOriginResolved}/api/og/${encodeURIComponent(profile.username)}.jpg?v=${OG_RENDER_VERSION}-${previewVersion}`,
    imageAlt: displayName
      ? `${displayName} (@${profile.username}) on Tinki`
      : `@${profile.username} on Tinki`,
    bundleStatus: "found",
    fetchedAt,
    bundle: {
      ...bundle,
      publicPageStatus,
    },
  };
}
