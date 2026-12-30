import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  ACCENT_STORAGE_KEY,
  computeThemeRevealGeometry,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_THEME_PREFERENCE,
  isLightAccentColor,
  normalizeAccentColor,
  normalizeThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type AccentColorId,
  type ResolvedTheme,
  type ThemePreference,
  type ThemeTransitionOrigin,
} from "./theme-utils";

export type {
  AccentColorId,
  AccentColorOption,
  ResolvedTheme,
  ThemePreference,
  ThemeTransitionOrigin,
} from "./theme-utils";
export {
  ACCENT_COLOR_OPTIONS,
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT_COLOR,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme-utils";

type ThemeContextValue = {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  accent: AccentColorId;
  setTheme: (next: ThemePreference, origin?: ThemeTransitionOrigin | null) => void;
  toggleTheme: (origin?: ThemeTransitionOrigin | null) => void;
  setAccent: (next: AccentColorId, origin?: ThemeTransitionOrigin | null) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME_PREFERENCE,
  resolvedTheme: "light",
  accent: DEFAULT_ACCENT_COLOR,
  setTheme: () => {},
  toggleTheme: () => {},
  setAccent: () => {},
});

export const useTheme = () => useContext(ThemeContext);

function readSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const THEME_SWITCHING_CLASS = "theme-switching";
const THEME_TRANSITION_ATTR = "data-theme-transition";
let wantedDark = false;
let wantedAccent: AccentColorId | null = null;
let switchPending = false;

function isValidOrigin(value: unknown): value is ThemeTransitionOrigin {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as ThemeTransitionOrigin).x === "number" &&
    typeof (value as ThemeTransitionOrigin).y === "number"
  );
}

function canAnimateThemeTransition(): boolean {
  return (
    typeof document !== "undefined" &&
    document.visibilityState !== "hidden" &&
    typeof document.startViewTransition === "function" &&
    !(
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
  );
}

function clearThemeTransitionVars(html: HTMLElement) {
  html.classList.remove(THEME_SWITCHING_CLASS);
  html.removeAttribute(THEME_TRANSITION_ATTR);
  html.style.removeProperty("--theme-vt-x");
  html.style.removeProperty("--theme-vt-y");
  html.style.removeProperty("--theme-vt-r");
}

function syncDocumentDarkClass(html: HTMLElement, isDark: boolean) {
  html.classList.toggle("dark", isDark);
  html.style.colorScheme = isDark ? "dark" : "light";
}

function syncDocumentAccentAttrs(html: HTMLElement, accent: AccentColorId) {
  html.setAttribute("data-accent", accent);
  html.setAttribute("data-accent-tone", isLightAccentColor(accent) ? "light" : "deep");
}

function runThemeViewTransition(
  kind: "to-dark" | "to-light" | "accent",
  origin: ThemeTransitionOrigin | null | undefined,
  update: () => void,
) {
  const html = document.documentElement;
  const { x, y, radius } = computeThemeRevealGeometry(
    window.innerWidth,
    window.innerHeight,
    origin,
  );
  html.style.setProperty("--theme-vt-x", `${x}px`);
  html.style.setProperty("--theme-vt-y", `${y}px`);
  html.style.setProperty("--theme-vt-r", `${radius}px`);
  html.setAttribute(THEME_TRANSITION_ATTR, kind);
  html.classList.add(THEME_SWITCHING_CLASS);
  switchPending = true;

  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(() => {
      switchPending = false;
      update();
    });
  } catch {
    switchPending = false;
    clearThemeTransitionVars(html);
    update();
    return;
  }

  transition.ready.catch(() => undefined);
  void transition.finished
    .catch(() => undefined)
    .finally(() => {
      switchPending = false;
      clearThemeTransitionVars(html);
      if (html.classList.contains("dark") !== wantedDark) {
        syncDocumentDarkClass(html, wantedDark);
      }
      if (wantedAccent && html.getAttribute("data-accent") !== wantedAccent) {
        syncDocumentAccentAttrs(html, wantedAccent);
      }
    });
}

function applyDocumentTheme(
  resolved: ResolvedTheme,
  animate = false,
  origin?: ThemeTransitionOrigin | null,
) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  wantedDark = resolved === "dark";
  if (switchPending) return;

  const update = () => syncDocumentDarkClass(html, wantedDark);

  if (!animate || html.classList.contains("dark") === wantedDark || !canAnimateThemeTransition()) {
    update();
    return;
  }

  runThemeViewTransition(wantedDark ? "to-dark" : "to-light", origin, update);
}

function applyDocumentAccent(
  accent: AccentColorId,
  animate = false,
  origin?: ThemeTransitionOrigin | null,
) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  wantedAccent = accent;
  if (switchPending) return;

  const update = () => syncDocumentAccentAttrs(html, wantedAccent ?? accent);

  if (!animate || html.getAttribute("data-accent") === accent || !canAnimateThemeTransition()) {
    update();
    return;
  }

  runThemeViewTransition("accent", origin, update);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [accent, setAccentState] = useState<AccentColorId>(DEFAULT_ACCENT_COLOR);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    setThemeState(normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY)));
    setAccentState(normalizeAccentColor(localStorage.getItem(ACCENT_STORAGE_KEY)));
    setSystemPrefersDark(readSystemPrefersDark());
    setHydrated(true);

    const syncFromStorage = (event: StorageEvent) => {
      if (!event.key || event.key === THEME_STORAGE_KEY) {
        setThemeState(normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY)));
      }
      if (!event.key || event.key === ACCENT_STORAGE_KEY) {
        setAccentState(normalizeAccentColor(localStorage.getItem(ACCENT_STORAGE_KEY)));
      }
    };

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };

    window.addEventListener("storage", syncFromStorage);
    media?.addEventListener("change", onMediaChange);
    return () => {
      window.removeEventListener("storage", syncFromStorage);
      media?.removeEventListener("change", onMediaChange);
    };
  }, []);

  const resolvedTheme = resolveTheme(theme, systemPrefersDark);

  useEffect(() => {
    if (!hydrated) return;
    applyDocumentTheme(resolvedTheme);
  }, [hydrated, resolvedTheme]);

  useEffect(() => {
    if (!hydrated) return;
    applyDocumentAccent(accent);
  }, [hydrated, accent]);

  const setTheme = (next: ThemePreference, origin?: ThemeTransitionOrigin | null) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* ignore storage errors */
    }
    setThemeState(next);
    applyDocumentTheme(
      resolveTheme(next, readSystemPrefersDark()),
      true,
      isValidOrigin(origin) ? origin : null,
    );
  };

  const toggleTheme = (origin?: ThemeTransitionOrigin | null) => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark", isValidOrigin(origin) ? origin : null);
  };

  const setAccent = (next: AccentColorId, origin?: ThemeTransitionOrigin | null) => {
    const normalized = normalizeAccentColor(next);
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
    } catch {
      /* ignore storage errors */
    }
    setAccentState(normalized);
    applyDocumentAccent(normalized, true, isValidOrigin(origin) ? origin : null);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, accent, setTheme, toggleTheme, setAccent }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
