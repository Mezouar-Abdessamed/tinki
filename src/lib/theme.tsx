import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  ACCENT_STORAGE_KEY,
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
} from "./theme-utils";

export type {
  AccentColorId,
  AccentColorOption,
  ResolvedTheme,
  ThemePreference,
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
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
  setAccent: (next: AccentColorId) => void;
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
let wantedDark = false;
let switchPending = false;

function applyDocumentTheme(resolved: ResolvedTheme, animate = false) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  wantedDark = resolved === "dark";
  if (switchPending) return; // the pending transition will apply the latest value

  const update = () => {
    html.classList.toggle("dark", wantedDark);
    html.style.colorScheme = wantedDark ? "dark" : "light";
  };

  if (
    !animate ||
    html.classList.contains("dark") === wantedDark ||
    document.visibilityState === "hidden" ||
    typeof document.startViewTransition !== "function" ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  ) {
    update();
    return;
  }

  // Cross-fade one GPU-composited snapshot of the page without per-element
  // transitions or dynamic <style> tag recalculations underneath.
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
    html.classList.remove(THEME_SWITCHING_CLASS);
    update();
    return;
  }

  transition.ready.catch(() => undefined);
  void transition.finished.finally(() => {
    switchPending = false;
    html.classList.remove(THEME_SWITCHING_CLASS);
    if (html.classList.contains("dark") !== wantedDark) {
      update();
    }
  });
}

function applyDocumentAccent(accent: AccentColorId) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.setAttribute("data-accent", accent);
  html.setAttribute("data-accent-tone", isLightAccentColor(accent) ? "light" : "deep");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [accent, setAccentState] = useState<AccentColorId>(DEFAULT_ACCENT_COLOR);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(false);

  useEffect(() => {
    setThemeState(normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY)));
    setAccentState(normalizeAccentColor(localStorage.getItem(ACCENT_STORAGE_KEY)));
    setSystemPrefersDark(readSystemPrefersDark());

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
    applyDocumentTheme(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    applyDocumentAccent(accent);
  }, [accent]);

  const setTheme = (next: ThemePreference) => {
    localStorage.setItem(THEME_STORAGE_KEY, next);
    setThemeState(next);
    applyDocumentTheme(resolveTheme(next, readSystemPrefersDark()), true);
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const setAccent = (next: AccentColorId) => {
    const normalized = normalizeAccentColor(next);
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
    } catch {
      /* ignore storage errors */
    }
    setAccentState(normalized);
    applyDocumentAccent(normalized);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, accent, setTheme, toggleTheme, setAccent }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
