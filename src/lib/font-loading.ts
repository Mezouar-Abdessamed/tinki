import type { FontFamilyKey } from "@/lib/profiles";

export type SupportedFontLang = "en" | "ar" | "es" | "fr" | "de";

/**
 * Core default English UI stylesheet (`Bricolage Grotesque` + `Plus Jakarta Sans`).
 * Kept as a single minimal request in `__root.tsx` so initial render never blocks
 * on 15 unused language and profile-theme font families.
 */
export const CORE_UI_FONT_STYLESHEET =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Plus+Jakarta+Sans:wght@400..700&display=swap";

/** Per-language Google Fonts loaded on demand when a non-English locale is active. */
export const LANGUAGE_FONT_STYLESHEETS: Readonly<Partial<Record<SupportedFontLang, string>>> = {
  ar: "https://fonts.googleapis.com/css2?family=Alexandria:wght@500..800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Readex+Pro:wght@400..700&display=swap",
  fr: "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..700&family=Source+Sans+3:ital,wght@0,400..700;1,400..700&display=swap",
  es: "https://fonts.googleapis.com/css2?family=Outfit:wght@400..700&family=DM+Sans:ital,opsz,wght@0,9..40,300..700;1,9..40,300..700&display=swap",
  de: "https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:ital,wght@0,400..800;1,400..800&family=Work+Sans:ital,wght@0,400..700;1,400..700&display=swap",
};

export const PROFILE_FONT_FAMILY_QUERIES: Readonly<Record<FontFamilyKey, string>> = {
  display: "Space+Grotesk:wght@300..700",
  sans: "DM+Sans:ital,opsz,wght@0,9..40,300..700;1,9..40,300..700",
  serif: "Playfair+Display:ital,wght@0,400..700;1,400..700",
  mono: "JetBrains+Mono:ital,wght@0,300..700;1,300..700",
  condensed: "Oswald:wght@300..700",
};

export const PROFILE_ALL_FONTS_STYLESHEET =
  "https://fonts.googleapis.com/css2?" +
  Object.values(PROFILE_FONT_FAMILY_QUERIES)
    .map((q) => `family=${q}`)
    .join("&") +
  "&display=swap";

export const AUTH_PRECONNECT_LINKS = [
  { rel: "preconnect", href: "https://apis.google.com" },
  { rel: "preconnect", href: "https://tactical-polymer-97cdj.firebaseapp.com" },
  { rel: "preconnect", href: "https://identitytoolkit.googleapis.com" },
] as const;

/**
 * Builds a minimal Google Fonts stylesheet URL containing only the unique
 * profile typography families referenced by a public card.
 */
export function buildProfileFontStylesheetUrl(
  families: ReadonlyArray<string | null | undefined>,
): string | null {
  const uniqueQueries: string[] = [];
  const seen = new Set<string>();

  for (const family of families) {
    if (typeof family !== "string") continue;
    const key = family.trim() as FontFamilyKey;
    const query = PROFILE_FONT_FAMILY_QUERIES[key];
    if (!query || seen.has(key)) continue;
    seen.add(key);
    uniqueQueries.push(`family=${query}`);
  }

  if (uniqueQueries.length === 0) return null;
  return `https://fonts.googleapis.com/css2?${uniqueQueries.join("&")}&display=swap`;
}

/**
 * Idempotently appends a non-render-blocking stylesheet link to `<head>` on the
 * client when optional language or preview typography fonts are needed.
 */
export function ensureStylesheetLink(href: string | null | undefined, doc?: Document | null): void {
  if (!href) return;
  const targetDoc = doc ?? (typeof document !== "undefined" ? document : null);
  if (!targetDoc?.head) return;

  const existing = targetDoc.head.querySelectorAll('link[rel="stylesheet"]');
  for (const el of existing) {
    if (el.getAttribute("href") === href) return;
  }

  const link = targetDoc.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.setAttribute("data-tinki-font", "dynamic");
  targetDoc.head.appendChild(link);
}

export function ensureLanguageFontsLoaded(lang: SupportedFontLang, doc?: Document | null): void {
  const href = LANGUAGE_FONT_STYLESHEETS[lang];
  if (href) {
    ensureStylesheetLink(href, doc);
  }
}

export function ensureProfileFontsLoaded(
  families?: ReadonlyArray<string | null | undefined>,
  doc?: Document | null,
): void {
  const href =
    families && families.length > 0
      ? buildProfileFontStylesheetUrl(families)
      : PROFILE_ALL_FONTS_STYLESHEET;
  ensureStylesheetLink(href, doc);
}
