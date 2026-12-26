import type { CSSProperties } from "react";

import {
  getProfileIconById,
  normalizeProfileIconId,
  normalizeProfilePatternColor,
  PROFILE_PATTERN_SLOTS,
  PROFILE_PATTERN_SLOTS_COMPACT,
  PROFILE_PATTERN_SLOTS_COVER,
  type ProfileIconId,
} from "@/lib/profile-icon-packs";
import { cn } from "@/lib/utils";

/**
 * Renders any profile-pack SVG via CSS alpha mask so all 369 static vector
 * assets stay out of the JS bundle, load lazily on demand, scale crisply, and
 * inherit the surrounding `currentColor` tint automatically.
 */
export function ProfileIconGlyph({
  iconId,
  className,
  style,
}: {
  iconId: ProfileIconId;
  className?: string;
  style?: CSSProperties;
}) {
  const icon = getProfileIconById(iconId);
  if (!icon) return null;

  return (
    <span
      aria-hidden="true"
      className={cn("inline-block shrink-0 bg-current", className)}
      style={{
        WebkitMaskImage: `url("${icon.url}")`,
        maskImage: `url("${icon.url}")`,
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        ...style,
      }}
    />
  );
}

/**
 * Telegram-inspired embossed upright icon halo rendered behind the profile
 * card's avatar, text, and links.
 */
export function ProfilePatternLayer({
  iconId,
  color,
  darkCard = false,
  hasCover = false,
  compact = false,
}: {
  iconId: string | null | undefined;
  color?: string | null | undefined;
  darkCard?: boolean;
  hasCover?: boolean;
  compact?: boolean;
}) {
  const normalizedId = normalizeProfileIconId(iconId);
  if (!normalizedId) return null;

  const normalizedColor = normalizeProfilePatternColor(color);
  const resolvedColor = normalizedColor ?? (darkCard ? "#FFFFFF" : "#0F172A");
  const baseOpacity = normalizedColor ? (darkCard ? 0.34 : 0.28) : darkCard ? 0.22 : 0.14;

  const slots = compact
    ? PROFILE_PATTERN_SLOTS_COMPACT
    : hasCover
      ? PROFILE_PATTERN_SLOTS_COVER
      : PROFILE_PATTERN_SLOTS;

  return (
    <div
      aria-hidden="true"
      data-profile-pattern={normalizedId}
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 select-none overflow-hidden ${hasCover ? "top-[38%]" : "top-0"}`}
      style={{
        color: resolvedColor,
        WebkitMaskImage: "radial-gradient(ellipse 96% 86% at 50% 30%, black 52%, transparent 100%)",
        maskImage: "radial-gradient(ellipse 96% 86% at 50% 30%, black 52%, transparent 100%)",
      }}
    >
      {slots.map((slot, idx) => (
        <span
          key={idx}
          className="absolute"
          style={{
            left: `${slot.x}%`,
            top: `${slot.y}%`,
            width: `${slot.size}px`,
            height: `${slot.size}px`,
            opacity: Number((baseOpacity * slot.opacity).toFixed(3)),
            transform: slot.rotate
              ? `translate(-50%, -50%) rotate(${slot.rotate}deg)`
              : "translate(-50%, -50%)",
          }}
        >
          <ProfileIconGlyph iconId={normalizedId} className="h-full w-full" />
        </span>
      ))}
    </div>
  );
}
