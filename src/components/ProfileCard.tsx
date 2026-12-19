import { useAvatarMedia } from "@/hooks/use-avatar-media";
import { preferences, type Personalization } from "@/lib/personalization";
import { Artwork, Pattern } from "./ProfileArtwork";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, Pencil, Sparkles } from "lucide-react";
import { ShareProfileCard } from "./dashboard/ShareProfileCard";
import { SocialLinksReadonly } from "./dashboard/SocialLinksReadonly";
import { QrCodeCard } from "./dashboard/QrCodeCard";
import { qrSettingsFromProfile, type QrSettingsRow } from "@/lib/qr-settings";

import { CoverBanner } from "@/components/CoverBanner";

import { SocialIcon } from "@/components/SocialIcon";
import { CustomLinksList } from "@/components/CustomLinksList";
import type { CustomLink } from "@/lib/custom-links";
import { SOCIAL_PLATFORMS, type SocialField, type SocialKey } from "@/lib/profile-validation";
import type { SocialLinkSetting } from "@/lib/social-link-settings";
import {
  profileUrl,
  profileCardBackground,
  socialIconStyles,
  textTypographyStyle,
  type CardAppearance,
  type FontFamilyKey,
  type FontStyleKey,
  type PageAppearance,
} from "@/lib/profiles";

export type ProfileCardData = QrSettingsRow & {
  show_qr_button?: boolean;
  personalization?: Personalization;
  id?: string;
  username: string;
  display_name?: string | null;
  bio?: string | null;
  verified?: boolean | null;
  name_font_family?: FontFamilyKey | null;
  name_font_weight?: number | null;
  name_font_style?: FontStyleKey | null;
  bio_font_family?: FontFamilyKey | null;
  bio_font_weight?: number | null;
  bio_font_style?: FontStyleKey | null;
  name_color?: string | null;
  bio_color?: string | null;
  cover_photo_x?: number | null;
  cover_photo_y?: number | null;
  cover_photo_path?: string | null;
} & Partial<Record<SocialField, string | null>> &
  CardAppearance &
  PageAppearance;

type ProfileCardProps = {
  layout?: "owner" | "visitor";
  profile: ProfileCardData;
  avatarUrl?: string | null | undefined;
  coverUrl?: string | null | undefined;
  compact?: boolean;
  hideAvatar?: boolean;
  hideSocialLinks?: boolean;
  onSocialClick?: ((platform: SocialKey) => void) | undefined;
  onCustomLinkClick?: ((linkId: string) => void) | undefined;
  customLinks?: CustomLink[];
  socialLinkSettings?: SocialLinkSetting[];
};

function initials(profile: ProfileCardData) {
  const source = (profile.display_name || profile.username || "?").trim();
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function hexLuminance(hex: string | null | undefined): number | null {
  if (!hex) return null;
  const cleaned = hex.trim().replace(/^#/, "");
  const expanded =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned;
  if (!/^[0-9a-f]{6}$/i.test(expanded)) return null;
  const r = parseInt(expanded.slice(0, 2), 16) / 255;
  const g = parseInt(expanded.slice(2, 4), 16) / 255;
  const b = parseInt(expanded.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
  );
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function isDarkCustomCard(profile: CardAppearance): boolean {
  if (profile.card_background_type === "default" || !profile.card_background_type) return false;
  const baseLum = hexLuminance(profile.card_background_color);
  if (baseLum === null) return false;
  if (profile.card_background_type === "solid") return baseLum <= 0.42;
  const gradLum = hexLuminance(profile.card_gradient_color);
  const avgLum = gradLum !== null ? (baseLum + gradLum) / 2 : baseLum;
  return avgLum <= 0.42;
}

export function ProfileCard({
  layout,
  profile,
  avatarUrl: rawAvatar,
  coverUrl,
  compact = false,
  hideAvatar = false,
  hideSocialLinks = false,
  onSocialClick,
  onCustomLinkClick,
  customLinks = [],
  socialLinkSettings = [],
}: ProfileCardProps) {
  const { src: avatarUrl, poster } = useAvatarMedia(rawAvatar);
  const settings = new Map(socialLinkSettings.map((item) => [item.platform, item]));
  const links = SOCIAL_PLATFORMS.filter((platform) => {
    const value = profile[platform.field];
    return (
      !hideSocialLinks &&
      typeof value === "string" &&
      value.trim().length > 0 &&
      (settings.get(platform.key)?.enabled ?? true)
    );
  }).sort(
    (a, b) =>
      (settings.get(a.key)?.position ?? SOCIAL_PLATFORMS.indexOf(a)) -
      (settings.get(b.key)?.position ?? SOCIAL_PLATFORMS.indexOf(b)),
  );
  const showVerifiedBadge = profile.verified === true;
  const hasCover = Boolean(profile.cover_photo_path || coverUrl);
  const background = profileCardBackground(profile);
  const darkCard = Boolean(background) && isDarkCustomCard(profile);
  const iconStyles = socialIconStyles(profile);
  const nameStyle = textTypographyStyle({
    family: profile.name_font_family ?? "display",
    weight: profile.name_font_weight ?? 600,
    style: profile.name_font_style ?? "normal",
    color: profile.name_color ?? (darkCard ? "#f8fafc" : null),
  });
  const bioStyle = textTypographyStyle({
    family: profile.bio_font_family ?? "sans",
    weight: profile.bio_font_weight ?? 400,
    style: profile.bio_font_style ?? "normal",
    color: profile.bio_color ?? (darkCard ? "#cbd5e1" : null),
  });

  if (layout) {
    const prefs = preferences(profile.personalization);
    const owner = layout === "owner";
    const url = profileUrl(profile.username);
    const showCode = owner || profile.show_qr_button !== false;
    const name = profile.display_name || profile.username;
    const status =
      prefs.status || prefs.text ? (
        <div className="status">
          {prefs.status && <Artwork id={prefs.status} />}
          {prefs.text}
        </div>
      ) : null;
    const surface = background ? { background } : undefined;
    return (
      <article
        className="tinki-profile"
        aria-label={owner ? "My Profile" : "Public profile"}
        style={
          {
            "--profile-accent": prefs.accent,
            "--panel": background,
            "--ink": profile.name_color ?? undefined,
          } as React.CSSProperties
        }
      >
        <section className="profile-hero" style={surface}>
          {hasCover && (
            <CoverBanner
              url={coverUrl ?? null}
              x={profile.cover_photo_x ?? 50}
              y={profile.cover_photo_y ?? 50}
              className="hero-cover"
            />
          )}
          <Pattern value={prefs} />
          <div className="hero-avatar">
            {prefs.frame && (
              <div className="avatar-frame">
                <Artwork id={prefs.frame} />
                <Artwork id={prefs.frame} />
              </div>
            )}
            {avatarUrl ? (
              <img src={avatarUrl} alt={name} className="size-full rounded-full object-cover" />
            ) : (
              initials(profile)
            )}
            {owner && (
              <Link to="/dashboard/informations" hash="avatar-editor" aria-label="Change picture">
                <Pencil />
              </Link>
            )}
          </div>
          <div className="hero-name">
            <h1 style={nameStyle}>
              {name}{" "}
              {showVerifiedBadge && <BadgeCheck aria-label="Verified account" className="inline" />}
            </h1>
            <p dir="ltr">@{profile.username}</p>
            {owner && status ? (
              <Link
                className="status-link"
                to="/dashboard/customize"
                hash="profile-status"
                aria-label="Edit status"
              >
                {status}
              </Link>
            ) : (
              status
            )}
          </div>
          <div className="hero-actions">
            {owner && (
              <Link to="/dashboard/informations">
                <Pencil size={18} /> Edit Profile
              </Link>
            )}
            <ShareProfileCard action="share" url={url} username={profile.username} />
          </div>
        </section>
        <section className="profile-about" style={surface}>
          <h2>
            <Sparkles />
            About Me{" "}
            {prefs.decorated && prefs.decoration && (
              <span className="ms-auto">
                <Artwork id={prefs.decoration} />
              </span>
            )}
          </h2>
          {profile.bio && <p style={bioStyle}>{profile.bio}</p>}
          <ShareProfileCard action="link" url={url} username={profile.username} />
        </section>
        <div className={showCode ? "profile-pair" : "profile-single"}>
          {showCode && (
            <QrCodeCard
              url={url}
              username={profile.username}
              settings={qrSettingsFromProfile(profile)}
              avatar={{ url: poster, fallback: name }}
            />
          )}
          <SocialLinksReadonly
            {...{ profile, owner, links, customLinks, onSocialClick, onCustomLinkClick }}
          />
        </div>
      </article>
    );
  }
  return (
    <div
      className={`panel relative overflow-hidden text-center ${profile.cover_photo_path || coverUrl ? "" : compact ? "p-5 sm:p-6" : "p-5 sm:p-10"}`}
      style={background ? { background } : undefined}
    >
      <div className={hasCover ? "relative" : "absolute inset-x-0 top-0"}>
        {hasCover && (
          <CoverBanner
            url={coverUrl ?? null}
            x={profile.cover_photo_x ?? 50}
            y={profile.cover_photo_y ?? 50}
            className="w-full"
          />
        )}
        {showVerifiedBadge ? (
          <BadgeCheck
            aria-label="Verified account"
            className={`absolute end-3 z-10 text-verified verified-spin ${hasCover ? "top-full mt-3" : "top-3"} ${compact ? "h-5 w-5" : "h-7 w-7"}`}
            style={{ filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.25))" }}
          />
        ) : null}
      </div>
      <div
        className={`relative flex flex-col items-center ${profile.cover_photo_path || coverUrl ? `${compact ? "px-5 pb-6 sm:px-6" : "px-5 pb-6 sm:px-10 sm:pb-10"} ${hideAvatar ? "pt-6" : "-mt-10 sm:-mt-14"}` : ""}`}
      >
        {!hideAvatar && (
          <div
            className={`overflow-hidden rounded-full border-2 border-surface bg-muted shadow-md ${
              compact ? "h-20 w-20" : "h-24 w-24 sm:h-28 sm:w-28"
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${profile.display_name || profile.username} profile picture`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-display text-2xl text-muted-foreground">
                {initials(profile)}
              </div>
            )}
          </div>
        )}

        <h2
          className={`mt-5 max-w-full break-words text-center ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`}
          style={nameStyle}
        >
          {profile.display_name || profile.username}
        </h2>
        <p
          className={`mt-1 max-w-full break-all font-mono text-xs tracking-wide ${
            darkCard ? "text-teal-300" : "text-primary"
          }`}
        >
          @{profile.username}
        </p>

        {profile.bio ? (
          <p
            className="mt-4 w-full max-w-sm break-words text-sm leading-relaxed text-muted-foreground"
            style={bioStyle}
          >
            {profile.bio}
          </p>
        ) : null}

        {links.length > 0 ? (
          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            {links.map((platform) => (
              <a
                key={platform.key}
                href={profile[platform.field] as string}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={platform.label}
                title={platform.label}
                onClick={() => onSocialClick?.(platform.key)}
                className="group flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-secondary/85 transition-all hover:-translate-y-0.5 hover:border-primary/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                style={{ ...iconStyles.wrapper, transitionDuration: "200ms" }}
              >
                <SocialIcon
                  platform={platform.key}
                  className="h-5 w-5 text-secondary-foreground transition-colors group-hover:text-primary"
                  style={iconStyles.icon}
                />
              </a>
            ))}
          </div>
        ) : customLinks.length === 0 ? (
          <p className="mt-7 text-xs text-muted-foreground">No links added yet</p>
        ) : null}
        <CustomLinksList
          links={customLinks}
          compact={compact}
          onLinkClick={onCustomLinkClick}
          iconStyles={iconStyles}
        />
      </div>
    </div>
  );
}
