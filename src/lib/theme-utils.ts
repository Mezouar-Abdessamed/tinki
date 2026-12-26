export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const ACCENT_COLOR_IDS = [
  "teal",
  "emerald",
  "cobalt",
  "coral",
  "mint",
  "sky",
  "lavender",
  "amber",
] as const;

export type AccentColorId = (typeof ACCENT_COLOR_IDS)[number];
export type AccentTone = "deep" | "light";

export interface AccentColorOption {
  id: AccentColorId;
  label: string;
  tone: AccentTone;
  lightSwatch: string;
  lightInk: string;
  darkSwatch: string;
  darkInk: string;
}

export const ACCENT_COLOR_OPTIONS: readonly AccentColorOption[] = [
  {
    id: "teal",
    label: "Teal",
    tone: "deep",
    lightSwatch: "oklch(0.47 0.115 202)",
    lightInk: "oklch(0.99 0.003 90)",
    darkSwatch: "oklch(0.7 0.125 195)",
    darkInk: "oklch(0.14 0.016 230)",
  },
  {
    id: "emerald",
    label: "Emerald",
    tone: "deep",
    lightSwatch: "oklch(0.48 0.13 160)",
    lightInk: "oklch(0.99 0.003 90)",
    darkSwatch: "oklch(0.74 0.14 160)",
    darkInk: "oklch(0.14 0.02 162)",
  },
  {
    id: "cobalt",
    label: "Cobalt",
    tone: "deep",
    lightSwatch: "oklch(0.48 0.165 258)",
    lightInk: "oklch(0.99 0.003 90)",
    darkSwatch: "oklch(0.71 0.145 254)",
    darkInk: "oklch(0.14 0.022 258)",
  },
  {
    id: "coral",
    label: "Coral",
    tone: "deep",
    lightSwatch: "oklch(0.54 0.185 22)",
    lightInk: "oklch(0.99 0.003 90)",
    darkSwatch: "oklch(0.73 0.155 24)",
    darkInk: "oklch(0.16 0.025 22)",
  },
  {
    id: "mint",
    label: "Mint",
    tone: "light",
    lightSwatch: "oklch(0.81 0.125 168)",
    lightInk: "oklch(0.19 0.032 174)",
    darkSwatch: "oklch(0.84 0.125 168)",
    darkInk: "oklch(0.15 0.026 174)",
  },
  {
    id: "sky",
    label: "Sky",
    tone: "light",
    lightSwatch: "oklch(0.8 0.11 232)",
    lightInk: "oklch(0.18 0.03 242)",
    darkSwatch: "oklch(0.82 0.115 232)",
    darkInk: "oklch(0.15 0.026 242)",
  },
  {
    id: "lavender",
    label: "Lavender",
    tone: "light",
    lightSwatch: "oklch(0.79 0.115 296)",
    lightInk: "oklch(0.2 0.035 296)",
    darkSwatch: "oklch(0.81 0.12 296)",
    darkInk: "oklch(0.16 0.03 296)",
  },
  {
    id: "amber",
    label: "Amber",
    tone: "light",
    lightSwatch: "oklch(0.82 0.138 80)",
    lightInk: "oklch(0.22 0.042 68)",
    darkSwatch: "oklch(0.84 0.135 82)",
    darkInk: "oklch(0.18 0.036 68)",
  },
];

export const LIGHT_ACCENT_COLOR_IDS: readonly AccentColorId[] = ACCENT_COLOR_OPTIONS.filter(
  (o) => o.tone === "light",
).map((o) => o.id);

export const THEME_STORAGE_KEY = "tinki-theme";
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "light";

export const ACCENT_STORAGE_KEY = "tinki-accent";
export const DEFAULT_ACCENT_COLOR: AccentColorId = "sky";

const ACCENT_ID_SET = new Set<string>(ACCENT_COLOR_IDS);
const LIGHT_ACCENT_SET = new Set<string>(LIGHT_ACCENT_COLOR_IDS);

export function normalizeThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === "light" || raw === "dark" || raw === "system") {
    return raw;
  }
  return DEFAULT_THEME_PREFERENCE;
}

export function normalizeAccentColor(raw: string | null | undefined): AccentColorId {
  if (typeof raw === "string" && ACCENT_ID_SET.has(raw)) {
    return raw as AccentColorId;
  }
  return DEFAULT_ACCENT_COLOR;
}

export function getAccentOption(id: AccentColorId): AccentColorOption {
  return ACCENT_COLOR_OPTIONS.find((option) => option.id === id) ?? ACCENT_COLOR_OPTIONS[0]!;
}

export function isLightAccentColor(id: AccentColorId): boolean {
  return LIGHT_ACCENT_SET.has(id);
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  return systemPrefersDark ? "dark" : "light";
}

export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');var d=t==='dark'||(t==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var el=document.documentElement;el.classList.toggle('dark',Boolean(d));el.style.colorScheme=d?'dark':'light';var a=localStorage.getItem('${ACCENT_STORAGE_KEY}');var allowed=${JSON.stringify(ACCENT_COLOR_IDS)};var lights=${JSON.stringify(LIGHT_ACCENT_COLOR_IDS)};var accent=allowed.indexOf(a)!==-1?a:'${DEFAULT_ACCENT_COLOR}';el.setAttribute('data-accent',accent);el.setAttribute('data-accent-tone',lights.indexOf(accent)!==-1?'light':'deep');}catch(e){}})();`;
