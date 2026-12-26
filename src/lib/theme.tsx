import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  DEFAULT_THEME_PREFERENCE,
  normalizeThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme-utils";

export type { ResolvedTheme, ThemePreference } from "./theme-utils";
export { THEME_STORAGE_KEY, THEME_INIT_SCRIPT } from "./theme-utils";

type ThemeContextValue = {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME_PREFERENCE,
  resolvedTheme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(false);

  useEffect(() => {
    setThemeState(normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY)));
    setSystemPrefersDark(readSystemPrefersDark());

    const syncFromStorage = (event: StorageEvent) => {
      if (event.key && event.key !== THEME_STORAGE_KEY) return;
      setThemeState(normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY)));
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

  const setTheme = (next: ThemePreference) => {
    localStorage.setItem(THEME_STORAGE_KEY, next);
    setThemeState(next);
    applyDocumentTheme(resolveTheme(next, readSystemPrefersDark()), true);
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
