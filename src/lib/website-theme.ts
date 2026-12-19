export const websiteThemes = [
  { id: "midnight-purple", name: "Midnight Purple" },
  { id: "obsidian", name: "Obsidian" },
  { id: "slate-blue", name: "Slate Blue" },
  { id: "soft-light", name: "Soft Light" },
  { id: "rosewood", name: "Rosewood" },
] as const;
export type WebsiteTheme = (typeof websiteThemes)[number]["id"];
export const defaultWebsiteTheme = websiteThemes[0].id;
export const websiteThemeKey = "tinki.website-theme";

export function websiteTheme(value: unknown): WebsiteTheme {
  return websiteThemes.find((theme) => theme.id === value)?.id ?? defaultWebsiteTheme;
}

export function cachedWebsiteTheme(uid?: string): WebsiteTheme {
  try {
    return websiteTheme(localStorage.getItem(uid ? websiteThemeKey + "." + uid : websiteThemeKey));
  } catch {
    return defaultWebsiteTheme;
  }
}

export function rememberWebsiteTheme(uid: string | undefined, theme: WebsiteTheme) {
  try {
    if (uid) localStorage.setItem(websiteThemeKey + "." + uid, theme);
    // Keep the last applied palette for this browser's signed-out pages.
    localStorage.setItem(websiteThemeKey, theme);
  } catch {
    /* Private browsing may disable local storage. Firestore is authoritative. */
  }
}

// Restore the palette before first paint. Only allow known IDs on the document.
export const websiteThemeBootstrap = `try{const t=localStorage.getItem("${websiteThemeKey}");if(${JSON.stringify(websiteThemes.map((t) => t.id))}.includes(t)){document.documentElement.dataset.websiteTheme=t;document.documentElement.classList.toggle("dark",t!=="soft-light")}}catch{}`;
