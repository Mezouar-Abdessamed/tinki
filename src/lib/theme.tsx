import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useAuth } from "./auth";
import { useLanguage } from "./i18n";
import { useWebsiteAppearance } from "./website-appearance";
import { defaultWebsiteTheme, websiteTheme, websiteThemeKey } from "./website-theme";
import {
  THEME_STORAGE_KEY,
  resolveTheme,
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
  theme: "dark",
  resolvedTheme: "dark",
  setTheme: () => {},
  toggleTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Browser storage can be disabled. */
  }
}

// The website palette remains the only writer of document colors. The mode
// controls select a palette, preserving this account's last dark choice.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { active, saved, apply, saving } = useWebsiteAppearance();
  const client = useQueryClient();
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const suffix = user ? "." + user.id : "";
  const modeKey = THEME_STORAGE_KEY + suffix;
  const darkKey = modeKey + ".dark";
  const [systemKey, setSystemKey] = useState("");
  const resolvedTheme = active === "soft-light" ? "light" : "dark";
  const theme = systemKey === modeKey ? "system" : resolvedTheme;

  function setTheme(next: ThemePreference) {
    if (saving || loading) return;
    const dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    const previous = websiteTheme(read(darkKey));
    const palette =
      resolveTheme(next, dark) === "light"
        ? "soft-light"
        : active !== "soft-light"
          ? active
          : previous === "soft-light"
            ? defaultWebsiteTheme
            : previous;
    remember(modeKey, next);
    setSystemKey(next === "system" ? modeKey : "");
    if (palette === saved && palette === active) return;
    apply(palette).catch(() => {
      setSystemKey("");
      remember(modeKey, saved === "soft-light" ? "light" : "dark");
      toast.error(t("Could not save the website theme. Please try again."));
    });
  }
  useEffect(() => {
    if (loading) return;
    const mode = read(modeKey);
    if (mode === "system") setTheme("system");
    else if (!user && !read(websiteThemeKey) && (mode === "light" || mode === "dark"))
      setTheme(mode);
    else setSystemKey("");
    // Restore the mode only when the signed-in account changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, modeKey]);
  useEffect(() => {
    if (loading || saving) return;
    if (saved !== "soft-light") remember(darkKey, saved);
    if (systemKey === modeKey) {
      const dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
      if ((saved === "soft-light") === dark) {
        setSystemKey("");
        remember(modeKey, saved === "soft-light" ? "light" : "dark");
      }
    }
  }, [loading, saving, saved, modeKey, darkKey, systemKey]);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const change = () => {
      if (theme === "system") setTheme("system");
    };
    const sync = (event: StorageEvent) => {
      if (event.key === modeKey && event.newValue === "system") setTheme("system");
      if (event.key === websiteThemeKey + suffix && event.newValue && !saving) {
        const value = websiteTheme(event.newValue);
        if (value !== saved) client.setQueryData(["website-theme", user?.id], value);
      }
    };
    media?.addEventListener("change", change);
    window.addEventListener("storage", sync);
    return () => {
      media?.removeEventListener("change", change);
      window.removeEventListener("storage", sync);
    };
  });
  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
