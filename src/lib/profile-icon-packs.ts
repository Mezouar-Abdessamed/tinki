import {
  PROFILE_ICON_PACKS,
  type ProfileIconDefinition,
  type ProfileIconPackDefinition,
  type ProfileIconPackId,
} from "./profile-icon-packs-data.generated";

export {
  PROFILE_ICON_PACKS,
  type ProfileIconDefinition,
  type ProfileIconPackDefinition,
  type ProfileIconPackId,
};

export type ProfileIconId = string;

export interface ProfilePatternSlot {
  /** Horizontal position in percent (0–100). */
  x: number;
  /** Vertical position in percent (0–100). */
  y: number;
  /** Rendered icon box size in px. */
  size: number;
  /** Base relative opacity multiplier (0–1). */
  opacity: number;
  /** Rotation angle in degrees. */
  rotate: number;
}

export interface ProfilePatternTintOption {
  id: string;
  label: string;
  /** null means automatic contrast against the card surface. */
  color: string | null;
}

export const PROFILE_PATTERN_TINTS: readonly ProfilePatternTintOption[] = [
  { id: "auto", label: "Auto", color: null },
  { id: "white", label: "Frost", color: "#FFFFFF" },
  { id: "sky", label: "Sky", color: "#38BDF8" },
  { id: "rose", label: "Rose", color: "#FB7185" },
  { id: "lavender", label: "Lavender", color: "#C084FC" },
  { id: "amber", label: "Amber", color: "#FBBF24" },
  { id: "mint", label: "Mint", color: "#34D399" },
  { id: "slate", label: "Ink", color: "#0F172A" },
];

/**
 * Maps IDs from earlier hand-coded icon packs to the closest equivalent in the
 * current 8 attached packs so previously saved profile decorations stay visible.
 */
export const LEGACY_ICON_ALIASES: Readonly<Record<string, string>> = {
  // Street / Bold
  "bold-fangs": "scary-fangs",
  "bold-skull": "mix-dark-skull-crack",
  "bold-dice": "mix-symbols-rolling-dices",
  "bold-bat": "scary-evil-bat",
  "bold-broken-heart": "mix-dark-broken-heart",
  "bold-web": "scary-spider-web",
  "bold-shuriken": "anime-ninja",
  "bold-eye": "scary-third-eye",
  "bold-mask": "scary-claw-slashes",
  "bold-spade": "symbols-spade-suit",
  "bold-club": "symbols-sparkles",
  "bold-ghost": "scary-ghost",
  // Cats
  "cats-grin": "cats-cat-happy",
  "cats-wink": "cats-cat-wink",
  "cats-sleepy": "cats-cat-sleepy",
  "cats-love": "cats-cat-love",
  "cats-cool": "cats-cat-nerd",
  "cats-wow": "cats-cat-surprised",
  "cats-paw": "mix-cute-paw-print",
  "cats-bow": "cats-cat-bow",
  "cats-bunny": "cute-rabbit-face",
  "cats-strawberry": "cute-strawberry",
  "cats-cherries": "cute-cherries",
  "cats-cloud": "cute-cloud",
  // Love & Y2K
  "vibe-hearts": "cute-two-hearts",
  "vibe-butterfly": "cute-butterfly",
  "vibe-flower": "cute-cherry-blossom",
  "vibe-lotus": "cats-cat-flower",
  "vibe-leaf": "cute-sparkling-heart",
  "vibe-plane": "symbols-comet",
  "vibe-headphones": "cats-cat-music",
  "vibe-coffee": "cats-cat-coffee",
  "vibe-camera": "cute-cherries",
  "vibe-ring": "mix-symbols-card-ace-hearts",
  "vibe-peace": "symbols-peace-symbol",
  "vibe-smile": "symbols-sparkles",
  // Badges
  "celestial-moon": "symbols-crescent-moon",
  "celestial-sun": "symbols-sun",
  "celestial-saturn": "mix-symbols-planet-core",
  "celestial-comet": "symbols-comet",
  "celestial-stars": "symbols-glowing-star",
  "celestial-snowflake": "symbols-snowflake",
  "celestial-eclipse": "mix-dark-moon",
  "celestial-cloud": "anime-zzz",
  "celestial-drop": "symbols-droplet",
  "celestial-wave": "anime-water-wave",
  "celestial-orbit": "mix-dark-ghost",
  "celestial-meteor": "symbols-sparkles",
  // Mood
  "minimal-sparkle": "symbols-sparkles",
  "minimal-star": "symbols-star",
  "minimal-heart": "cute-smiling-cat-with-heart-eyes",
  "minimal-crown": "fantasy-crown",
  "minimal-bolt": "symbols-high-voltage",
  "minimal-diamond": "mix-symbols-diamond-hard",
  "minimal-infinity": "symbols-infinity",
  "minimal-flame": "symbols-fire",
  "minimal-music": "symbols-musical-notes",
  "minimal-shield": "fantasy-dragon-shield",
  "minimal-compass": "symbols-compass",
  "minimal-award": "symbols-trophy",
};

export const PROFILE_PATTERN_ICONS: readonly ProfileIconDefinition[] = PROFILE_ICON_PACKS.flatMap(
  (pack) => pack.icons,
);

const ICON_MAP = new Map<string, ProfileIconDefinition>(
  PROFILE_PATTERN_ICONS.map((icon) => [icon.id, icon]),
);

export const PROFILE_PATTERN_ICON_IDS: readonly ProfileIconId[] = PROFILE_PATTERN_ICONS.map(
  (icon) => icon.id,
);

export function normalizeProfileIconId(value: unknown): ProfileIconId | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (ICON_MAP.has(trimmed)) return trimmed;
  const aliased = LEGACY_ICON_ALIASES[trimmed];
  if (aliased && ICON_MAP.has(aliased)) return aliased;
  return null;
}

export function isValidProfileIconId(value: unknown): value is ProfileIconId {
  return normalizeProfileIconId(value) !== null;
}

export function getProfileIconById(value: unknown): ProfileIconDefinition | null {
  const id = normalizeProfileIconId(value);
  return id ? (ICON_MAP.get(id) ?? null) : null;
}

export function getProfileIconPackForId(value: unknown): ProfileIconPackId {
  const icon = getProfileIconById(value);
  return icon ? icon.pack : "scary";
}

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export function normalizeProfilePatternColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : null;
}

/**
 * Upright symmetrical Telegram-style halo around the avatar (no cover photo),
 * matching Telegram's embossed profile header wallpaper geometry.
 */
export const PROFILE_PATTERN_SLOTS: readonly ProfilePatternSlot[] = [
  // Top flanking pair
  { x: 20, y: 10, size: 27, opacity: 0.78, rotate: 0 },
  { x: 80, y: 10, size: 27, opacity: 0.78, rotate: 0 },
  // Inner crisp halo flanking the avatar circle
  { x: 28, y: 20, size: 31, opacity: 0.96, rotate: 0 },
  { x: 72, y: 20, size: 31, opacity: 0.96, rotate: 0 },
  { x: 9, y: 24, size: 26, opacity: 0.62, rotate: 0 },
  { x: 91, y: 24, size: 26, opacity: 0.62, rotate: 0 },
  { x: 20, y: 31, size: 29, opacity: 0.86, rotate: 0 },
  { x: 80, y: 31, size: 29, opacity: 0.86, rotate: 0 },
  // Under-avatar arc framing the display name
  { x: 28, y: 40, size: 28, opacity: 0.88, rotate: 0 },
  { x: 72, y: 40, size: 28, opacity: 0.88, rotate: 0 },
  { x: 13, y: 47, size: 24, opacity: 0.56, rotate: 0 },
  { x: 87, y: 47, size: 24, opacity: 0.56, rotate: 0 },
  // Subtle lower symmetry
  { x: 22, y: 61, size: 24, opacity: 0.44, rotate: 0 },
  { x: 78, y: 61, size: 24, opacity: 0.44, rotate: 0 },
  { x: 12, y: 78, size: 22, opacity: 0.28, rotate: 0 },
  { x: 88, y: 78, size: 22, opacity: 0.28, rotate: 0 },
];

/**
 * Upright scatter slots tuned when the card has a cover photo above the avatar.
 */
export const PROFILE_PATTERN_SLOTS_COVER: readonly ProfilePatternSlot[] = [
  { x: 18, y: 12, size: 28, opacity: 0.88, rotate: 0 },
  { x: 82, y: 12, size: 28, opacity: 0.88, rotate: 0 },
  { x: 8, y: 30, size: 23, opacity: 0.56, rotate: 0 },
  { x: 92, y: 30, size: 23, opacity: 0.56, rotate: 0 },
  { x: 27, y: 30, size: 27, opacity: 0.78, rotate: 0 },
  { x: 73, y: 30, size: 27, opacity: 0.78, rotate: 0 },
  { x: 18, y: 52, size: 26, opacity: 0.62, rotate: 0 },
  { x: 82, y: 52, size: 26, opacity: 0.62, rotate: 0 },
  { x: 10, y: 74, size: 22, opacity: 0.36, rotate: 0 },
  { x: 90, y: 74, size: 22, opacity: 0.36, rotate: 0 },
  { x: 30, y: 88, size: 21, opacity: 0.28, rotate: 0 },
  { x: 70, y: 88, size: 21, opacity: 0.28, rotate: 0 },
];

/**
 * Balanced upright scatter for compact card previews.
 */
export const PROFILE_PATTERN_SLOTS_COMPACT: readonly ProfilePatternSlot[] = [
  { x: 22, y: 12, size: 21, opacity: 0.88, rotate: 0 },
  { x: 78, y: 12, size: 21, opacity: 0.88, rotate: 0 },
  { x: 11, y: 27, size: 21, opacity: 0.74, rotate: 0 },
  { x: 89, y: 27, size: 21, opacity: 0.74, rotate: 0 },
  { x: 26, y: 39, size: 20, opacity: 0.76, rotate: 0 },
  { x: 74, y: 39, size: 20, opacity: 0.76, rotate: 0 },
  { x: 12, y: 56, size: 19, opacity: 0.46, rotate: 0 },
  { x: 88, y: 56, size: 19, opacity: 0.46, rotate: 0 },
  { x: 22, y: 77, size: 18, opacity: 0.3, rotate: 0 },
  { x: 78, y: 77, size: 18, opacity: 0.3, rotate: 0 },
];
