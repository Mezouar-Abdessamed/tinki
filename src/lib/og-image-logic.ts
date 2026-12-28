import { SOCIAL_PLATFORMS } from "@/lib/profile-validation";
import {
  TINKI_ICON_PATH,
  TINKI_LOGO_PATH,
  TINKI_LOGO_VIEWBOX_HEIGHT,
  TINKI_LOGO_VIEWBOX_WIDTH,
} from "@/lib/tinki-brand-tokens";

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_RENDER_VERSION = "8";

// Centered public-card frame inside the 1200×630 share canvas
export const OG_CARD_WIDTH = 560;
export const OG_CARD_X = Math.round((OG_IMAGE_WIDTH - OG_CARD_WIDTH) / 2);
export const OG_CARD_RADIUS = 28;
export const OG_COVER_HEIGHT = 207; // Exact 851/315 cover aspect ratio at 560px wide
export const OG_AVATAR_SIZE = 120;
export const OG_AVATAR_RADIUS = OG_AVATAR_SIZE / 2;
export const OG_AVATAR_CX = Math.round(OG_IMAGE_WIDTH / 2);

// Legacy exports kept for compatibility with existing callers/tests
export const OG_AVATAR_X = OG_AVATAR_CX - OG_AVATAR_RADIUS;
export const OG_AVATAR_Y = 142;

export const DEFAULT_VERIFIED_BADGE_HEX = "#D98A1A";
export const DEFAULT_OG_ACCENT_HEX = "#38BDF8";

export interface OgCustomLinkPreview {
  name: string;
}

export interface OgProfileInput {
  username: string;
  displayName?: string | null;
  bio?: string | null;
  verified?: boolean;
  verifiedBadgeColor?: string | null;
  // Card appearance
  cardBackgroundType?: string | null;
  cardBackgroundColor?: string | null;
  cardGradientColor?: string | null;
  cardGradientAngle?: number | null;
  // Page appearance
  pageBackgroundType?: string | null;
  pageBackgroundColor?: string | null;
  pageGradientColor?: string | null;
  pageGradientAngle?: number | null;
  // Typography
  nameFontFamily?: string | null;
  nameFontWeight?: number | null;
  nameFontStyle?: string | null;
  nameColor?: string | null;
  bioFontFamily?: string | null;
  bioFontWeight?: number | null;
  bioFontStyle?: string | null;
  bioColor?: string | null;
  // Social icons & links
  socialIconColor?: string | null;
  socialIconBgColor?: string | null;
  socialPlatforms?: string[];
  customLinks?: OgCustomLinkPreview[];
  socialCount?: number;
  customLinkCount?: number;
  // Cover & avatar state
  coverPhotoX?: number | null;
  coverPhotoY?: number | null;
  hasCoverPhoto?: boolean;
  hasAvatarPhoto?: boolean;
  hasPageBackgroundImage?: boolean;
  // Decoration
  patternIconId?: string | null;
  patternIconColor?: string | null;
  // Host label
  hostLabel?: string | null;
}

export interface OgTheme {
  isDark: boolean;
  bgStart: string;
  bgEnd: string;
  cardFill: string;
  cardBorder: string;
  accent: string;
  accentSoft: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  divider: string;
  avatarBg: string;
  avatarText: string;
  avatarRing: string;
  dotColor: string;
  dotOpacity: number;
  iconBg: string;
  iconBorder: string;
  iconColor: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
}

export interface OgCardGeometry {
  cardX: number;
  cardY: number;
  cardW: number;
  cardH: number;
  cardRx: number;
  coverH: number;
  hasCover: boolean;
  avatarSize: number;
  avatarR: number;
  avatarCx: number;
  avatarCy: number;
  avatarX: number;
  avatarY: number;
  badgeCx: number;
  badgeCy: number;
  brandLogoX: number;
  brandLogoY: number;
  brandLogoW: number;
  brandLogoH: number;
  nameY: number;
  nameFontSize: number;
  handleY: number;
  bioLines: string[];
  bioStartY: number;
  bioLineHeight: number;
  visibleSocials: string[];
  extraSocialCount: number;
  socialRowY: number;
  socialTileSize: number;
  socialGap: number;
  socialRows: string[][];
  visibleLinks: OgCustomLinkPreview[];
  linksSectionY: number;
  extraLinkCount: number;
}

const HEX6_RE = /^#[0-9a-f]{6}$/i;
const SAFE_USERNAME_RE = /^[a-z0-9_-]{1,20}$/;

export type OgImageFormat = "jpeg" | "png";

export function resolveOgImageFormat(raw: string): OgImageFormat {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.endsWith(".jpg") || cleaned.endsWith(".jpeg")) {
    return "jpeg";
  }
  return "png";
}

export function normalizeOgUsername(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\.(?:png|jpe?g)$/i, "");
  if (!cleaned || !SAFE_USERNAME_RE.test(cleaned)) return null;
  return cleaned;
}

/**
 * Returns a single alphanumeric/hyphen query token (e.g. "8-1798385328") so
 * stricter chat link scrapers never trip on encoded colons or ampersands.
 */
export function buildOgImageVersionToken(updatedAt?: string | number | null): string {
  if (updatedAt === null || updatedAt === undefined || updatedAt === "") {
    return OG_RENDER_VERSION;
  }
  const ms =
    typeof updatedAt === "number"
      ? Number.isFinite(updatedAt)
        ? updatedAt
        : Number.NaN
      : Date.parse(updatedAt);
  if (!Number.isFinite(ms) || ms <= 0) {
    return OG_RENDER_VERSION;
  }
  return `${OG_RENDER_VERSION}-${Math.floor(ms / 1000)}`;
}

export type OgSocialSettingInput = {
  platform: string;
  enabled?: boolean | null;
  position?: number | null;
};

export type OgPreviewVersionSource = {
  username?: string | null;
  display_name?: string | null;
  bio?: string | null;
  avatar_path?: string | null;
  cover_photo_path?: string | null;
  cover_photo_x?: number | string | null;
  cover_photo_y?: number | string | null;
  verified?: boolean | null;
  verified_badge_color?: string | null;
  card_background_type?: string | null;
  card_background_color?: string | null;
  card_gradient_color?: string | null;
  card_gradient_angle?: number | string | null;
  page_background_type?: string | null;
  page_background_color?: string | null;
  page_gradient_color?: string | null;
  page_gradient_angle?: number | string | null;
  page_background_use_image?: boolean | null;
  page_background_media_type?: string | null;
  page_background_image_url?: string | null;
  page_background_image_mode?: string | null;
  name_color?: string | null;
  social_icon_color?: string | null;
  social_icon_bg_color?: string | null;
  social_link_settings?: ReadonlyArray<OgSocialSettingInput> | null;
} & Record<string, unknown>;

function normalizePreviewString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizePreviewColor(value: unknown): string {
  return normalizePreviewString(value).toUpperCase();
}

function normalizePreviewNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback;
}

/**
 * Returns the ordered list of enabled social platform keys that appear on the OG preview card.
 * Shared between the image renderer and the share-link version hash so both always agree.
 */
export function resolveOgActiveSocialPlatforms(
  record: Record<string, unknown>,
  settings?: ReadonlyArray<OgSocialSettingInput> | null,
): string[] {
  const map = new Map((settings ?? []).map((s) => [s.platform, s]));
  return SOCIAL_PLATFORMS.filter((platform) => {
    const val = record[platform.field];
    return (
      typeof val === "string" && val.trim().length > 0 && (map.get(platform.key)?.enabled ?? true)
    );
  })
    .sort(
      (a, b) =>
        (map.get(a.key)?.position ?? SOCIAL_PLATFORMS.indexOf(a)) -
        (map.get(b.key)?.position ?? SOCIAL_PLATFORMS.indexOf(b)),
    )
    .map((p) => p.key);
}

/**
 * Computes a deterministic positive 32-bit integer hash representing ONLY the fields
 * rendered in the link preview (OG meta tags and preview card image).
 * Changes to unrelated fields (QR settings, fonts unused by the card, updated_at,
 * custom links, videos, or hidden/inactive settings) keep the number unchanged.
 */
export function computeOgPreviewVersion(source: OgPreviewVersionSource): number {
  const cardTypeRaw = normalizePreviewString(source.card_background_type) || "default";
  const cardType =
    cardTypeRaw === "solid" || cardTypeRaw === "linear" || cardTypeRaw === "radial"
      ? cardTypeRaw
      : "default";

  const pageTypeRaw = normalizePreviewString(source.page_background_type) || "solid";
  const pageType = pageTypeRaw === "linear" || pageTypeRaw === "radial" ? pageTypeRaw : "solid";

  const usePageImage =
    Boolean(source.page_background_use_image) &&
    normalizePreviewString(source.page_background_media_type) !== "video";
  const pageBgImage = usePageImage ? normalizePreviewString(source.page_background_image_url) : "";
  const pageBgMode =
    pageBgImage && normalizePreviewString(source.page_background_image_mode) === "repeat"
      ? "repeat"
      : pageBgImage
        ? "cover"
        : "";

  const coverPath = normalizePreviewString(source.cover_photo_path);
  const verified = Boolean(source.verified);

  const canonical = {
    u: normalizePreviewString(source.username).toLowerCase(),
    n: normalizePreviewString(source.display_name),
    b: truncateOgText(normalizePreviewString(source.bio), 160),
    a: normalizePreviewString(source.avatar_path),
    c: coverPath,
    cx: coverPath ? normalizePreviewNumber(source.cover_photo_x, 50) : 50,
    cy: coverPath ? normalizePreviewNumber(source.cover_photo_y, 50) : 50,
    v: verified ? 1 : 0,
    vc: verified ? sanitizeHexColor(source.verified_badge_color, DEFAULT_VERIFIED_BADGE_HEX) : "",
    ct: cardType,
    cc: cardType === "default" ? "" : normalizePreviewColor(source.card_background_color),
    cg:
      cardType === "linear" || cardType === "radial"
        ? normalizePreviewColor(source.card_gradient_color)
        : "",
    ca: cardType === "linear" ? normalizePreviewNumber(source.card_gradient_angle, 135) : 0,
    pt: pageType,
    pc: normalizePreviewColor(source.page_background_color),
    pg:
      pageType === "linear" || pageType === "radial"
        ? normalizePreviewColor(source.page_gradient_color)
        : "",
    pa: pageType === "linear" ? normalizePreviewNumber(source.page_gradient_angle, 160) : 0,
    pi: pageBgImage,
    pm: pageBgMode,
    nc: normalizePreviewColor(source.name_color),
    sic: normalizePreviewColor(source.social_icon_color),
    sib: normalizePreviewColor(source.social_icon_bg_color),
    s: resolveOgActiveSocialPlatforms(source, source.social_link_settings),
  };

  // FNV-1a 32-bit unsigned hash (fast, pure JS, identical in browser and server)
  const serialized = JSON.stringify(canonical);
  let hash = 0x811c9dc5;
  for (let i = 0; i < serialized.length; i++) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const unsigned = hash >>> 0;
  return unsigned === 0 ? 1 : unsigned;
}

export function sanitizeHexColor(raw: string | null | undefined, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return HEX6_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function escapeXml(raw: string): string {
  let stripped = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    const isInvalidControl =
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f;
    if (!isInvalidControl) stripped += ch;
  }
  return stripped
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function truncateOgText(raw: string, maxChars: number): string {
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed || maxChars <= 0) return "";
  const chars = Array.from(collapsed);
  if (chars.length <= maxChars) return collapsed;
  return `${chars
    .slice(0, Math.max(1, maxChars - 1))
    .join("")
    .trimEnd()}…`;
}

export function ogInitials(displayName: string | null | undefined, username: string): string {
  const source = (displayName || username || "T").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const chars = parts.slice(0, 2).map((part) => Array.from(part)[0]?.toUpperCase() ?? "");
  return chars.join("") || "T";
}

export function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

function hexLuminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const lin = [r, g, b].map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

export function isDarkHex(hex: string): boolean {
  return hexLuminance(sanitizeHexColor(hex, "#0B1220")) <= 0.42;
}

function blendHex(a: string, b: string, ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio));
  const ar = Number.parseInt(a.slice(1, 3), 16);
  const ag = Number.parseInt(a.slice(3, 5), 16);
  const ab = Number.parseInt(a.slice(5, 7), 16);
  const br = Number.parseInt(b.slice(1, 3), 16);
  const bg = Number.parseInt(b.slice(3, 5), 16);
  const bb = Number.parseInt(b.slice(5, 7), 16);
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(ar + (br - ar) * t)}${toHex(ag + (bg - ag) * t)}${toHex(ab + (bb - ab) * t)}`;
}

export function cssAngleToSvgCoords(angleDeg: number): {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
} {
  const clamped = Number.isFinite(angleDeg) ? ((angleDeg % 360) + 360) % 360 : 135;
  const rad = ((clamped - 90) * Math.PI) / 180;
  const x1 = 0.5 - Math.cos(rad) * 0.5;
  const y1 = 0.5 - Math.sin(rad) * 0.5;
  const x2 = 0.5 + Math.cos(rad) * 0.5;
  const y2 = 0.5 + Math.sin(rad) * 0.5;
  return {
    x1: `${(x1 * 100).toFixed(1)}%`,
    y1: `${(y1 * 100).toFixed(1)}%`,
    x2: `${(x2 * 100).toFixed(1)}%`,
    y2: `${(y2 * 100).toFixed(1)}%`,
  };
}

export function buildOgTheme(
  input: Pick<
    OgProfileInput,
    | "cardBackgroundType"
    | "cardBackgroundColor"
    | "cardGradientColor"
    | "pageBackgroundType"
    | "pageBackgroundColor"
    | "pageGradientColor"
    | "socialIconColor"
    | "socialIconBgColor"
    | "nameColor"
    | "bioColor"
  >,
): OgTheme {
  const cardType = input.cardBackgroundType ?? "default";
  const hasCustomCard =
    (cardType === "solid" || cardType === "linear" || cardType === "radial") &&
    HEX6_RE.test((input.cardBackgroundColor ?? "").trim());

  const pageType = input.pageBackgroundType ?? "solid";
  const hasCustomPage = HEX6_RE.test((input.pageBackgroundColor ?? "").trim());
  const pageStart = hasCustomPage
    ? sanitizeHexColor(input.pageBackgroundColor, "#F6F6F3")
    : "#F2F4F7";
  const pageEnd =
    hasCustomPage && (pageType === "linear" || pageType === "radial")
      ? sanitizeHexColor(input.pageGradientColor, pageStart)
      : pageStart;

  if (!hasCustomCard) {
    const iconBg = sanitizeHexColor(input.socialIconBgColor, "#F3F4F6");
    const iconColor = sanitizeHexColor(input.socialIconColor, "#1E293B");
    return {
      isDark: false,
      bgStart: hasCustomPage ? pageStart : "#EEF2F7",
      bgEnd: hasCustomPage ? pageEnd : "#E2E8F0",
      cardFill: "#FFFFFF",
      cardBorder: "rgba(15, 23, 42, 0.10)",
      accent: "#0284C7",
      accentSoft: "#38BDF8",
      textPrimary: sanitizeHexColor(input.nameColor, "#1E2430"),
      textSecondary: "#0284C7",
      textMuted: sanitizeHexColor(input.bioColor, "#64748B"),
      divider: "rgba(15, 23, 42, 0.08)",
      avatarBg: "#E2E8F0",
      avatarText: "#334155",
      avatarRing: "#FFFFFF",
      dotColor: "#334155",
      dotOpacity: 0.06,
      iconBg,
      iconBorder: HEX6_RE.test((input.socialIconBgColor ?? "").trim())
        ? iconBg
        : "rgba(15, 23, 42, 0.09)",
      iconColor,
      pillBg: "#F3F4F6",
      pillBorder: "rgba(15, 23, 42, 0.09)",
      pillText: "#1E293B",
    };
  }

  const cardBase = sanitizeHexColor(input.cardBackgroundColor, "#111827");
  const cardGrad =
    cardType === "linear" || cardType === "radial"
      ? sanitizeHexColor(input.cardGradientColor, blendHex(cardBase, "#38BDF8", 0.2))
      : cardBase;
  const avgLum = (hexLuminance(cardBase) + hexLuminance(cardGrad)) / 2;
  const dark = avgLum <= 0.42;

  if (dark) {
    const iconBg = sanitizeHexColor(input.socialIconBgColor, blendHex(cardBase, "#FFFFFF", 0.12));
    const iconColor = sanitizeHexColor(input.socialIconColor, "#F1F5F9");
    return {
      isDark: true,
      bgStart: hasCustomPage ? pageStart : "#0B1020",
      bgEnd: hasCustomPage ? pageEnd : "#1E293B",
      cardFill: cardBase,
      cardBorder: "rgba(255, 255, 255, 0.14)",
      accent: DEFAULT_OG_ACCENT_HEX,
      accentSoft: "#5EEAD4",
      textPrimary: sanitizeHexColor(input.nameColor, "#F8FAFC"),
      textSecondary: "#5EEAD4",
      textMuted: sanitizeHexColor(input.bioColor, "#CBD5E1"),
      divider: "rgba(255, 255, 255, 0.12)",
      avatarBg: blendHex(cardBase, "#334155", 0.5),
      avatarText: "#F8FAFC",
      avatarRing: "#FFFFFF",
      dotColor: "#E2E8F0",
      dotOpacity: 0.06,
      iconBg,
      iconBorder: HEX6_RE.test((input.socialIconBgColor ?? "").trim())
        ? iconBg
        : "rgba(255, 255, 255, 0.14)",
      iconColor,
      pillBg: blendHex(cardBase, "#FFFFFF", 0.08),
      pillBorder: "rgba(255, 255, 255, 0.13)",
      pillText: "#F1F5F9",
    };
  }

  const iconBg = sanitizeHexColor(input.socialIconBgColor, blendHex(cardBase, "#0F172A", 0.07));
  const iconColor = sanitizeHexColor(input.socialIconColor, "#0F172A");
  return {
    isDark: false,
    bgStart: hasCustomPage ? pageStart : blendHex(cardBase, "#CBD5E1", 0.3),
    bgEnd: hasCustomPage ? pageEnd : blendHex(cardGrad, "#CBD5E1", 0.2),
    cardFill: cardBase,
    cardBorder: "rgba(15, 23, 42, 0.12)",
    accent: "#0284C7",
    accentSoft: "#38BDF8",
    textPrimary: sanitizeHexColor(input.nameColor, "#0F172A"),
    textSecondary: "#0284C7",
    textMuted: sanitizeHexColor(input.bioColor, "#334155"),
    divider: "rgba(15, 23, 42, 0.10)",
    avatarBg: blendHex(cardBase, "#0F172A", 0.08),
    avatarText: "#0F172A",
    avatarRing: "#FFFFFF",
    dotColor: "#334155",
    dotOpacity: 0.06,
    iconBg,
    iconBorder: HEX6_RE.test((input.socialIconBgColor ?? "").trim())
      ? iconBg
      : "rgba(15, 23, 42, 0.10)",
    iconColor,
    pillBg: blendHex(cardBase, "#0F172A", 0.05),
    pillBorder: "rgba(15, 23, 42, 0.10)",
    pillText: "#0F172A",
  };
}

export function computeOgCardGeometry(input: OgProfileInput): OgCardGeometry {
  const hasCover = Boolean(input.hasCoverPhoto);
  const allSocials = Array.isArray(input.socialPlatforms) ? input.socialPlatforms : [];
  const maxSocials = 7;
  const visibleSocials = allSocials.slice(0, maxSocials);
  const extraSocialCount = Math.max(0, allSocials.length - maxSocials);
  const socialTileSize = 48;
  const socialGap = 12;
  const socialRows = visibleSocials.length > 0 ? [visibleSocials] : [];

  // Custom links are intentionally excluded from share preview cards (social links only)
  const visibleLinks: OgCustomLinkPreview[] = [];
  const extraLinkCount = 0;

  // Centered Tinki navbar lockup (pure vector path — zero OS font dependency)
  const brandLogoW = 216;
  const brandLogoH = Math.round(
    (brandLogoW * TINKI_LOGO_VIEWBOX_HEIGHT) / TINKI_LOGO_VIEWBOX_WIDTH,
  );

  // Measure vertical content height cleanly from top of card (relative offset = 0)
  const coverH = hasCover ? OG_COVER_HEIGHT : 0;
  const avatarSize = hasCover ? OG_AVATAR_SIZE : 132;
  const avatarR = avatarSize / 2;
  const avatarRelCy = hasCover ? coverH : 48 + avatarR;
  let relY = avatarRelCy + avatarR;

  const hasSocials = visibleSocials.length > 0;
  // Balanced spacing placing the Tinki lockup centered between pfp and social icons
  relY += hasSocials ? 44 : 56;
  const brandLogoRelY = relY;
  relY += brandLogoH;

  let socialRowRelY = relY;
  if (hasSocials) {
    relY += 44;
    socialRowRelY = relY;
    relY += socialTileSize;
    relY += 48;
  } else {
    relY += 56;
  }

  const cardH = Math.min(556, Math.max(hasCover ? 440 : 360, Math.round(relY)));
  const cardY = Math.round((OG_IMAGE_HEIGHT - cardH) / 2);

  // If min card height padded the card slightly when no socials exist, re-center lockup in body
  const bodyTopRelY = avatarRelCy + avatarR;
  const centeredBrandRelY = hasSocials
    ? brandLogoRelY
    : Math.round(bodyTopRelY + (cardH - bodyTopRelY - brandLogoH) / 2);

  const avatarCy = cardY + avatarRelCy;
  const badgeCx = OG_CARD_X + OG_CARD_WIDTH - 28;
  const badgeCy = hasCover ? cardY + coverH + 28 : cardY + 28;

  return {
    cardX: OG_CARD_X,
    cardY,
    cardW: OG_CARD_WIDTH,
    cardH,
    cardRx: OG_CARD_RADIUS,
    coverH,
    hasCover,
    avatarSize,
    avatarR,
    avatarCx: OG_AVATAR_CX,
    avatarCy,
    avatarX: OG_AVATAR_CX - avatarR,
    avatarY: avatarCy - avatarR,
    badgeCx,
    badgeCy,
    brandLogoX: Math.round(OG_AVATAR_CX - brandLogoW / 2),
    brandLogoY: cardY + centeredBrandRelY,
    brandLogoW,
    brandLogoH,
    nameY: cardY + centeredBrandRelY + brandLogoH,
    nameFontSize: 0,
    handleY: cardY + centeredBrandRelY + brandLogoH,
    bioLines: [],
    bioStartY: cardY + centeredBrandRelY + brandLogoH,
    bioLineHeight: 0,
    visibleSocials,
    extraSocialCount,
    socialRowY: cardY + socialRowRelY,
    socialTileSize,
    socialGap,
    socialRows,
    visibleLinks,
    linksSectionY: cardY + relY,
    extraLinkCount,
  };
}

function verifiedBadgeSvg(cx: number, cy: number, color: string, size = 28): string {
  const safeColor = sanitizeHexColor(color, DEFAULT_VERIFIED_BADGE_HEX);
  const scale = Number((size / 24).toFixed(3));
  const half = size / 2;
  return `<g transform="translate(${(cx - half).toFixed(1)}, ${(cy - half).toFixed(1)}) scale(${scale})">
    <path fill="none" stroke="${safeColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/>
    <path fill="none" stroke="${safeColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4"/>
  </g>`;
}

function socialIconInnerSvg(platform: string, color: string): string {
  const s = `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
  const f = `fill="${color}"`;
  switch (platform) {
    case "instagram":
      return `<rect ${s} width="20" height="20" x="2" y="2" rx="5" ry="5"/><path ${s} d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line ${s} x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>`;
    case "facebook":
      return `<path ${s} d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>`;
    case "tiktok":
      return `<circle ${s} cx="8" cy="18" r="4"/><path ${s} d="M12 18V2l7 4"/>`;
    case "snapchat":
      return `<path ${s} d="M9 10h.01"/><path ${s} d="M15 10h.01"/><path ${s} d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>`;
    case "linkedin":
      return `<path ${s} d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect ${s} width="4" height="12" x="2" y="9"/><circle ${s} cx="4" cy="4" r="2"/>`;
    case "x":
      return `<path ${f} d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/>`;
    case "youtube":
      return `<path ${s} d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path ${s} d="m10 15 5-3-5-3z"/>`;
    case "whatsapp":
      return `<path ${s} d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>`;
    case "telegram":
      return `<path ${s} d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path ${s} d="m21.854 2.147-10.94 10.939"/>`;
    case "discord":
      return `<path ${f} d="M20.317 4.369A19.79 19.79 0 0 0 15.432 3c-.21.375-.456.88-.625 1.28a18.27 18.27 0 0 0-5.614 0A12.6 12.6 0 0 0 8.56 3a19.74 19.74 0 0 0-4.886 1.372C.556 9.035-.32 13.58.118 18.058A19.93 19.93 0 0 0 6.11 21c.482-.66.91-1.36 1.28-2.096-.702-.264-1.372-.59-2.004-.973.168-.123.333-.252.492-.384 3.873 1.79 8.07 1.79 11.897 0 .16.132.325.261.492.384-.633.384-1.304.71-2.006.974.37.735.797 1.436 1.28 2.095a19.9 19.9 0 0 0 5.993-2.942c.5-5.177-.838-9.68-3.217-13.69ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.42 0-1.333.955-2.42 2.157-2.42 1.21 0 2.176 1.096 2.157 2.42 0 1.335-.955 2.42-2.157 2.42Zm7.96 0c-1.183 0-2.157-1.085-2.157-2.42 0-1.333.955-2.42 2.157-2.42 1.21 0 2.176 1.096 2.157 2.42 0 1.335-.947 2.42-2.157 2.42Z"/>`;
    case "github":
      return `<path ${s} d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path ${s} d="M9 18c-4.51 2-5-2-7-2"/>`;
    case "steam":
      return `<path ${s} d="M21 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2Z"/><path ${s} d="M6 15v-2"/><path ${s} d="M12 15V9"/><circle ${s} cx="12" cy="6" r="3"/>`;
    case "epicgames":
      return `<line ${s} x1="6" x2="10" y1="11" y2="11"/><line ${s} x1="8" x2="8" y1="9" y2="13"/><line ${s} x1="15" x2="15.01" y1="12" y2="12"/><line ${s} x1="18" x2="18.01" y1="10" y2="10"/><path ${s} d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>`;
    case "threads":
      return `<circle ${s} cx="12" cy="12" r="4"/><path ${s} d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>`;
    case "reddit":
      return `<path ${f} d="M24 11.78a2.57 2.57 0 0 0-4.36-1.84 12.6 12.6 0 0 0-6.87-2.2l1.17-5.5 3.82.81a1.84 1.84 0 1 0 .2-1.2L13.6.95a.6.6 0 0 0-.71.46l-1.3 6.13a12.6 12.6 0 0 0-6.96 2.2 2.57 2.57 0 1 0-2.84 4.2 5.1 5.1 0 0 0-.06.8c0 4.06 4.73 7.36 10.56 7.36s10.56-3.3 10.56-7.36a5.1 5.1 0 0 0-.06-.8A2.57 2.57 0 0 0 24 11.78ZM6.3 13.6a1.84 1.84 0 1 1 3.68 0 1.84 1.84 0 0 1-3.68 0Zm10.3 4.86c-1.26 1.26-3.67 1.36-4.38 1.36-.7 0-3.11-.1-4.37-1.36a.48.48 0 0 1 .68-.68c.8.8 2.5 1.08 3.7 1.08 1.19 0 2.9-.28 3.7-1.08a.48.48 0 1 1 .67.68Zm-.29-3.02a1.84 1.84 0 1 1 0-3.68 1.84 1.84 0 0 1 0 3.68Z"/>`;
    case "twitch":
      return `<path ${s} d="M21 2H3v16h5v4l4-4h5l4-4V2zm-10 9V7m5 4V7"/>`;
    default:
      return `<path ${s} d="M9 17H7A5 5 0 0 1 7 7h2"/><path ${s} d="M15 7h2a5 5 0 1 1 0 10h-2"/><line ${s} x1="8" x2="16" y1="12" y2="12"/>`;
  }
}

export function buildOgAvatarRingSvg(
  theme: OgTheme,
  options?: { verified?: boolean; verifiedBadgeColor?: string | null; geom?: OgCardGeometry },
): string {
  const g = options?.geom;
  const cx = g?.avatarCx ?? OG_AVATAR_CX;
  const cy = g?.avatarCy ?? OG_AVATAR_Y;
  const r = g?.avatarR ?? OG_AVATAR_RADIUS;
  const bx = g?.badgeCx ?? OG_CARD_X + OG_CARD_WIDTH - 28;
  const by = g?.badgeCy ?? OG_AVATAR_Y;
  const badgeColor = sanitizeHexColor(options?.verifiedBadgeColor, DEFAULT_VERIFIED_BADGE_HEX);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">
  <circle cx="${cx}" cy="${cy}" r="${r + 2.5}" fill="none" stroke="${theme.avatarRing}" stroke-width="4" />
  ${options?.verified ? verifiedBadgeSvg(bx, by, badgeColor, 28) : ""}
</svg>`;
}

function buildBackgroundDefsAndFill(
  prefix: string,
  type: string | null | undefined,
  startColor: string,
  endColor: string,
  angle: number | null | undefined,
  rectAttr: string,
): { def: string; fill: string } {
  const safeStart = sanitizeHexColor(startColor, "#0B1020");
  const safeEnd = sanitizeHexColor(endColor, safeStart);
  if (type === "radial" && safeStart !== safeEnd) {
    return {
      def: `<radialGradient id="${prefix}-grad" cx="50%" cy="0%" r="100%">
        <stop offset="0%" stop-color="${safeStart}" />
        <stop offset="100%" stop-color="${safeEnd}" />
      </radialGradient>`,
      fill: `<rect ${rectAttr} fill="url(#${prefix}-grad)" />`,
    };
  }
  if (type === "linear" && safeStart !== safeEnd) {
    const coords = cssAngleToSvgCoords(angle ?? 135);
    return {
      def: `<linearGradient id="${prefix}-grad" x1="${coords.x1}" y1="${coords.y1}" x2="${coords.x2}" y2="${coords.y2}">
        <stop offset="0%" stop-color="${safeStart}" />
        <stop offset="100%" stop-color="${safeEnd}" />
      </linearGradient>`,
      fill: `<rect ${rectAttr} fill="url(#${prefix}-grad)" />`,
    };
  }
  return {
    def: "",
    fill: `<rect ${rectAttr} fill="${safeStart}" />`,
  };
}

/**
 * Layer 1: Page background + drop shadow + clipped profile card surface fill.
 * When `hasPageBackgroundImage` is true, canvas background is left transparent
 * so the composited background image shows behind the card.
 */
export function buildOgCardBackdropSvg(input: OgProfileInput, geom?: OgCardGeometry): string {
  const theme = buildOgTheme(input);
  const g = geom ?? computeOgCardGeometry(input);

  const pageType =
    input.pageBackgroundType === "linear" || input.pageBackgroundType === "radial"
      ? input.pageBackgroundType
      : input.pageBackgroundColor
        ? "solid"
        : "linear";
  const pageBg = buildBackgroundDefsAndFill(
    "og-page",
    pageType,
    theme.bgStart,
    theme.bgEnd,
    input.pageGradientAngle ?? 160,
    `width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}"`,
  );

  const cardType =
    input.cardBackgroundType === "linear" || input.cardBackgroundType === "radial"
      ? input.cardBackgroundType
      : "solid";
  const cardGradEnd =
    cardType === "linear" || cardType === "radial"
      ? sanitizeHexColor(input.cardGradientColor, theme.cardFill)
      : theme.cardFill;
  const cardBg = buildBackgroundDefsAndFill(
    "og-card",
    cardType,
    theme.cardFill,
    cardGradEnd,
    input.cardGradientAngle ?? 135,
    `x="${g.cardX}" y="${g.cardY}" width="${g.cardW}" height="${g.cardH}" rx="${g.cardRx}"`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">
  <defs>
    ${input.hasPageBackgroundImage ? "" : pageBg.def}
    ${cardBg.def}
    <filter id="og-card-shadow" x="-15%" y="-15%" width="130%" height="140%">
      <feDropShadow dx="0" dy="18" stdDeviation="24" flood-color="#020617" flood-opacity="${theme.isDark ? "0.48" : "0.14"}" />
    </filter>
    <radialGradient id="og-avatar-shadow" cx="50%" cy="50%" r="50%">
      <stop offset="65%" stop-color="#020617" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#020617" stop-opacity="0" />
    </radialGradient>
  </defs>

  ${input.hasPageBackgroundImage ? "" : pageBg.fill}

  <!-- Subtle outer card elevation shadow -->
  <rect x="${g.cardX}" y="${g.cardY}" width="${g.cardW}" height="${g.cardH}" rx="${g.cardRx}" fill="${theme.cardFill}" filter="url(#og-card-shadow)" />

  <!-- Card surface fill -->
  ${cardBg.fill}
</svg>`;
}

/**
 * Layer 2 (overlay): Pure-vector card border, avatar ring/fallback icon, verified badge,
 * centered Tinki navbar brand lockup, and social icon tiles.
 * Intentionally contains zero <text> nodes so it renders identically across every server
 * container regardless of OS or font runtime support.
 */
export function buildOgCardForegroundSvg(input: OgProfileInput, geom?: OgCardGeometry): string {
  const theme = buildOgTheme(input);
  const g = geom ?? computeOgCardGeometry(input);

  const badgeColor = sanitizeHexColor(input.verifiedBadgeColor, DEFAULT_VERIFIED_BADGE_HEX);
  const logoScale = Number((g.brandLogoW / TINKI_LOGO_VIEWBOX_WIDTH).toFixed(6));

  // Social tiles row
  const showOverflowTile = g.extraSocialCount > 0;
  const totalTiles = g.visibleSocials.length + (showOverflowTile ? 1 : 0);
  const rowWidth =
    totalTiles > 0 ? totalTiles * g.socialTileSize + (totalTiles - 1) * g.socialGap : 0;
  const rowStartX = g.avatarCx - rowWidth / 2;

  const socialTilesSvg = g.visibleSocials
    .map((platform, idx) => {
      const tx = rowStartX + idx * (g.socialTileSize + g.socialGap);
      const ty = g.socialRowY;
      const iconScale = 0.88;
      const ix = tx + (g.socialTileSize - 24 * iconScale) / 2;
      const iy = ty + (g.socialTileSize - 24 * iconScale) / 2;
      return `<g>
        <rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${g.socialTileSize}" height="${g.socialTileSize}" rx="12" fill="${theme.iconBg}" stroke="${theme.iconBorder}" stroke-width="1.2" />
        <g transform="translate(${ix.toFixed(1)}, ${iy.toFixed(1)}) scale(${iconScale})">
          ${socialIconInnerSvg(platform, theme.iconColor)}
        </g>
      </g>`;
    })
    .join("\n  ");

  const overflowTileSvg = showOverflowTile
    ? (() => {
        const tx = rowStartX + g.visibleSocials.length * (g.socialTileSize + g.socialGap);
        const ty = g.socialRowY;
        const cx = tx + g.socialTileSize / 2;
        const cy = ty + g.socialTileSize / 2;
        return `<g>
          <rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${g.socialTileSize}" height="${g.socialTileSize}" rx="12" fill="${theme.iconBg}" stroke="${theme.iconBorder}" stroke-width="1.2" />
          <circle cx="${(cx - 8).toFixed(1)}" cy="${cy.toFixed(1)}" r="2.2" fill="${theme.iconColor}" />
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.2" fill="${theme.iconColor}" />
          <circle cx="${(cx + 8).toFixed(1)}" cy="${cy.toFixed(1)}" r="2.2" fill="${theme.iconColor}" />
        </g>`;
      })()
    : "";

  const fallbackAvatarSvg = input.hasAvatarPhoto
    ? ""
    : `<circle cx="${g.avatarCx}" cy="${g.avatarCy}" r="${g.avatarR}" fill="${theme.avatarBg}" />
       <g transform="translate(${g.avatarCx}, ${g.avatarCy}) scale(2.2) translate(-12, -12)" fill="none" stroke="${theme.avatarText}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
         <circle cx="12" cy="8.5" r="3.8" />
         <path d="M5.5 19.2a6.5 6.5 0 0 1 13 0" />
       </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">
  <!-- Card border stroke on top of cover banner -->
  <rect x="${g.cardX}" y="${g.cardY}" width="${g.cardW}" height="${g.cardH}" rx="${g.cardRx}" fill="none" stroke="${theme.cardBorder}" stroke-width="1.8" />

  <!-- Avatar slot ring & vector fallback -->
  ${fallbackAvatarSvg}
  <circle cx="${g.avatarCx}" cy="${g.avatarCy}" r="${g.avatarR + 1.5}" fill="none" stroke="${theme.avatarRing}" stroke-width="3.5" />

  <!-- Verified badge (exact top-end corner of card, below cover if present) -->
  ${input.verified ? verifiedBadgeSvg(g.badgeCx, g.badgeCy, badgeColor, 28) : ""}

  <!-- Centered Tinki brand lockup (same vector mark + wordmark as navbar) -->
  <g transform="translate(${g.brandLogoX}, ${g.brandLogoY}) scale(${logoScale})">
    <path fill="${theme.textPrimary}" fill-rule="evenodd" d="${TINKI_LOGO_PATH}" />
  </g>

  <!-- Social icon tiles -->
  ${socialTilesSvg}
  ${overflowTileSvg}
</svg>`;
}

/**
 * Full single-layer SVG representation (useful for unit tests and vector preview).
 */
export function buildOgCardSvg(input: OgProfileInput): string {
  const backdrop = buildOgCardBackdropSvg(input);
  const foreground = buildOgCardForegroundSvg(input);
  const innerForeground = foreground.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return backdrop.replace(/<\/svg>\s*$/, `${innerForeground}\n</svg>`);
}

export function buildOgDefaultCardSvg(hostLabel = "tinki-my.ai.studio"): string {
  const host = truncateOgText(hostLabel.replace(/^https?:\/\//, ""), 34);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">
  <defs>
    <linearGradient id="og-def-bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0B1220" />
      <stop offset="100%" stop-color="#0F1B33" />
    </linearGradient>
    <radialGradient id="og-def-glow" cx="24%" cy="22%" r="60%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0" />
    </radialGradient>
    <pattern id="og-def-dots" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.4" fill="#94A3B8" fill-opacity="0.11" />
    </pattern>
  </defs>
  <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#og-def-bg)" />
  <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#og-def-glow)" />
  <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#og-def-dots)" />
  <rect x="64" y="56" width="1072" height="518" rx="34" fill="#111A2E" stroke="rgba(148, 163, 184, 0.22)" stroke-width="2" />
  <g transform="translate(128, 128)">
    <rect width="76" height="76" rx="20" fill="#0F172A" stroke="rgba(255,255,255,0.18)" stroke-width="2" />
    <g transform="translate(38 38) scale(0.034) translate(-788.9 -638.0)">
      <path fill="#F8FAFC" fill-rule="evenodd" d="${TINKI_ICON_PATH}" />
    </g>
    <text x="98" y="52" font-family="Noto Sans, sans-serif" font-size="44" font-weight="700" fill="#F8FAFC">Tinki</text>
  </g>
  <text x="128" y="308" font-family="Noto Sans, sans-serif" font-size="60" font-weight="700" fill="#F8FAFC">Every social link,</text>
  <text x="128" y="378" font-family="Noto Sans, sans-serif" font-size="60" font-weight="700" fill="#7DD3FC">one personal page.</text>
  <text x="128" y="446" font-family="Noto Sans, sans-serif" font-size="26" font-weight="400" fill="#CBD5E1">Custom links, scannable QR codes, and live visitor insights.</text>
  <line x1="128" y1="490" x2="1072" y2="490" stroke="rgba(148, 163, 184, 0.18)" stroke-width="2" />
  <text x="1072" y="534" text-anchor="end" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="24" font-weight="600" fill="#7DD3FC">${escapeXml(host)}</text>
</svg>`;
}
