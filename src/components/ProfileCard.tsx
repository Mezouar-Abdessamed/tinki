import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { BadgeCheck } from "lucide-react";
import { CoverBanner } from "@/components/CoverBanner";
import { ProfilePatternLayer } from "@/components/ProfilePatternLayer";

import { SocialIcon } from "@/components/SocialIcon";
import { CustomLinksList } from "@/components/CustomLinksList";
import {
  PROFILE_CARD_MAX_TILT_DEG,
  computeCardTilt,
  formatCardTiltTransform,
} from "@/lib/card-tilt";
import type { CustomLink } from "@/lib/custom-links";
import { isProfileVerified } from "@/lib/early-supporters";
import { SOCIAL_PLATFORMS, type SocialField, type SocialKey } from "@/lib/social-platforms";
import type { SocialLinkSetting } from "@/lib/social-link-settings";
import { normalizeVerifiedBadgeColor } from "@/lib/verified-badge";
import {
  profileCardBackground,
  socialIconStyles,
  textTypographyStyle,
  type CardAppearance,
  type FontFamilyKey,
  type FontStyleKey,
  type PageAppearance,
} from "@/lib/profiles";

export type ProfileCardData = {
  id?: string;
  username: string;
  display_name?: string | null;
  bio?: string | null;
  verified?: boolean | null;
  created_at?: string | null;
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
  profile: ProfileCardData;
  avatarUrl?: string | null | undefined;
  coverUrl?: string | null | undefined;
  compact?: boolean;
  hideAvatar?: boolean;
  onSocialClick?: ((platform: SocialKey) => void) | undefined;
  onCustomLinkClick?: ((linkId: string) => void) | undefined;
  customLinks?: CustomLink[];
  socialLinkSettings?: SocialLinkSetting[];
  patternIconId?: string | null | undefined;
  patternIconColor?: string | null | undefined;
  verifiedBadgeColor?: string | null | undefined;
  tilt?: boolean;
};

const TILT_TRACK_TRANSITION = "transform 110ms ease-out";
const TILT_RESET_TRANSITION = "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)";
const TILT_RESET_CLEAR_MS = 440;
const NEUTRAL_TILT_TRANSFORM = formatCardTiltTransform({ rotateX: 0, rotateY: 0 });

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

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
  profile,
  avatarUrl,
  coverUrl,
  compact = false,
  hideAvatar = false,
  onSocialClick,
  onCustomLinkClick,
  customLinks = [],
  socialLinkSettings = [],
  patternIconId,
  patternIconColor,
  verifiedBadgeColor,
  tilt = false,
}: ProfileCardProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const activeTouchPointerIdRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      activeTouchPointerIdRef.current = null;
      if (rafRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (resetTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    };
  }, []);

  const clearResetTimer = () => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  };

  const scheduleTiltUpdate = (clientX: number, clientY: number) => {
    const wrapper = wrapperRef.current;
    const card = cardRef.current;
    if (!wrapper || !card) return;
    clearResetTimer();
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const rect = wrapper.getBoundingClientRect();
      const angles = computeCardTilt({
        clientX,
        clientY,
        rect,
        maxDeg: PROFILE_CARD_MAX_TILT_DEG,
      });
      card.style.willChange = "transform";
      card.style.transition = TILT_TRACK_TRANSITION;
      card.style.transform = formatCardTiltTransform(angles);
    });
  };

  const resetTilt = () => {
    const card = cardRef.current;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!card) return;
    clearResetTimer();
    if (prefersReducedMotion()) {
      card.style.transition = "";
      card.style.transform = "";
      card.style.willChange = "";
      return;
    }
    card.style.transition = TILT_RESET_TRANSITION;
    card.style.transform = NEUTRAL_TILT_TRANSFORM;
    resetTimerRef.current = window.setTimeout(() => {
      resetTimerRef.current = null;
      if (cardRef.current) {
        cardRef.current.style.willChange = "";
      }
    }, TILT_RESET_CLEAR_MS);
  };

  const handleTiltPointerEnter = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tilt || event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const card = cardRef.current;
    if (!card) return;
    clearResetTimer();
    card.style.willChange = "transform";
    card.style.transition = TILT_TRACK_TRANSITION;
  };

  const handleTiltPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tilt || event.pointerType === "mouse" || prefersReducedMotion()) return;
    if (
      activeTouchPointerIdRef.current !== null &&
      activeTouchPointerIdRef.current !== event.pointerId
    ) {
      return;
    }
    activeTouchPointerIdRef.current = event.pointerId;
    scheduleTiltUpdate(event.clientX, event.clientY);
  };

  const handleTiltPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tilt || prefersReducedMotion()) return;
    if (event.pointerType === "mouse") {
      scheduleTiltUpdate(event.clientX, event.clientY);
      return;
    }
    if (
      activeTouchPointerIdRef.current !== null &&
      activeTouchPointerIdRef.current !== event.pointerId
    ) {
      return;
    }
    activeTouchPointerIdRef.current = event.pointerId;
    scheduleTiltUpdate(event.clientX, event.clientY);
  };

  const handleTiltPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tilt || event.pointerType === "mouse") return;
    if (
      activeTouchPointerIdRef.current !== null &&
      activeTouchPointerIdRef.current !== event.pointerId
    ) {
      return;
    }
    activeTouchPointerIdRef.current = null;
    resetTilt();
  };

  const handleTiltPointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tilt) return;
    if (event.pointerType !== "mouse") {
      if (
        activeTouchPointerIdRef.current !== null &&
        activeTouchPointerIdRef.current !== event.pointerId
      ) {
        return;
      }
      activeTouchPointerIdRef.current = null;
    }
    resetTilt();
  };

  const settings = new Map(socialLinkSettings.map((item) => [item.platform, item]));
  const links = SOCIAL_PLATFORMS.filter((platform) => {
    const value = profile[platform.field];
    return (
      typeof value === "string" &&
      value.trim().length > 0 &&
      (settings.get(platform.key)?.enabled ?? true)
    );
  }).sort(
    (a, b) =>
      (settings.get(a.key)?.position ?? SOCIAL_PLATFORMS.indexOf(a)) -
      (settings.get(b.key)?.position ?? SOCIAL_PLATFORMS.indexOf(b)),
  );
  const showVerifiedBadge = isProfileVerified(profile);
  const customBadgeColor = normalizeVerifiedBadgeColor(verifiedBadgeColor);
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

  const cardNode = (
    <div
      ref={cardRef}
      data-profile-tilt-card={tilt ? "true" : undefined}
      className={`panel relative overflow-hidden text-center ${profile.cover_photo_path || coverUrl ? "" : compact ? "p-5 sm:p-6" : "p-5 sm:p-7"}`}
      style={background ? { background } : undefined}
    >
      <ProfilePatternLayer
        iconId={patternIconId}
        color={patternIconColor}
        darkCard={darkCard}
        hasCover={hasCover}
        compact={compact}
      />
      <div className={hasCover ? "relative z-10" : "absolute inset-x-0 top-0 z-10"}>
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
            className={`absolute end-3 z-10 verified-spin ${customBadgeColor ? "" : "text-verified"} ${hasCover ? "top-full mt-3" : "top-3"} ${compact ? "h-5 w-5" : "h-7 w-7"}`}
            style={{
              ...(customBadgeColor ? { color: customBadgeColor } : null),
              filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.25))",
            }}
          />
        ) : null}
      </div>
      <div
        className={`relative z-10 flex flex-col items-center ${profile.cover_photo_path || coverUrl ? `${compact ? "px-5 pb-6 sm:px-6" : "px-5 pb-5 sm:px-7 sm:pb-7"} ${hideAvatar ? "pt-6" : "-mt-10 sm:-mt-14"}` : ""}`}
      >
        {!hideAvatar && (
          <div
            className={`overflow-hidden rounded-full bg-muted shadow-md ring-2 ring-[var(--public-layer-2)] ${
              compact ? "h-20 w-20" : "h-24 w-24 sm:h-28 sm:w-28"
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${profile.display_name || profile.username} profile picture`}
                draggable={false}
                onContextMenu={(event) => event.preventDefault()}
                className="h-full w-full select-none object-cover [-webkit-touch-callout:none]"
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
          dir="ltr"
          className={`mt-1 max-w-full break-all font-mono text-xs tracking-wide ${
            darkCard ? "text-teal-300" : "text-primary"
          }`}
        >
          @{profile.username}
        </p>

        {profile.bio ? (
          <p
            translate="no"
            data-no-i18n=""
            className="mt-4 w-full max-w-sm break-words text-sm leading-relaxed text-muted-foreground"
            style={bioStyle}
          >
            {profile.bio}
          </p>
        ) : null}

        {links.length > 0 ? (
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {links.map((platform) => (
              <a
                key={platform.key}
                href={profile[platform.field] as string}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={platform.label}
                title={platform.label}
                data-tactile-press="true"
                onClick={() => onSocialClick?.(platform.key)}
                className={`group flex h-11 w-11 items-center justify-center rounded-lg transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.94] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                  iconStyles.wrapper.backgroundColor
                    ? ""
                    : darkCard
                      ? "bg-white/14 text-white hover:bg-white/22"
                      : "public-layer-3 hover:bg-[var(--public-layer-3-hover)]"
                }`}
                style={{ ...iconStyles.wrapper, transitionDuration: "160ms" }}
              >
                <SocialIcon
                  platform={platform.key}
                  className={`h-5 w-5 transition-colors group-hover:text-primary ${
                    darkCard && !iconStyles.icon.color ? "text-white" : "text-secondary-foreground"
                  }`}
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

  if (!tilt) return cardNode;

  return (
    <div
      ref={wrapperRef}
      data-profile-tilt-wrapper="true"
      onPointerEnter={handleTiltPointerEnter}
      onPointerDown={handleTiltPointerDown}
      onPointerMove={handleTiltPointerMove}
      onPointerUp={handleTiltPointerUp}
      onPointerLeave={handleTiltPointerLeave}
      onPointerCancel={handleTiltPointerLeave}
    >
      {cardNode}
    </div>
  );
}
