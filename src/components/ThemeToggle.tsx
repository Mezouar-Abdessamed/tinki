import type { MouseEvent } from "react";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { getThemeTransitionOriginFromEvent } from "@/lib/theme-utils";
import { cn } from "@/lib/utils";

function ThemeToggleIcons() {
  return (
    <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center">
      <Sun
        aria-hidden="true"
        className="absolute h-4 w-4 text-foreground/80 -rotate-90 scale-0 opacity-0 transition-[transform,opacity,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:rotate-0 dark:scale-100 dark:opacity-100 dark:group-hover/theme:rotate-12 dark:group-hover/theme:text-primary motion-reduce:transition-none"
      />
      <Moon
        aria-hidden="true"
        className="absolute h-4 w-4 text-foreground/80 rotate-0 scale-100 opacity-100 transition-[transform,opacity,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/theme:-rotate-12 group-hover/theme:text-primary dark:rotate-90 dark:scale-0 dark:opacity-0 motion-reduce:transition-none"
      />
    </span>
  );
}

export function ThemeToggle({
  showLabel = false,
  className,
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const isDark = resolvedTheme === "dark";
  const label = isDark ? t("Switch to light mode") : t("Switch to dark mode");

  const handleToggle = (event: MouseEvent<HTMLButtonElement>) => {
    toggleTheme(getThemeTransitionOriginFromEvent(event));
  };

  if (showLabel) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleToggle}
        aria-label={label}
        className={cn(
          "group/theme h-10 w-full justify-start gap-3 rounded-xl transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] motion-reduce:transition-none",
          className,
        )}
      >
        <ThemeToggleIcons />
        <span className="hidden dark:inline">{t("Light mode")}</span>
        <span className="dark:hidden">{t("Dark mode")}</span>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className={cn(
        "group/theme shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 motion-reduce:transition-none",
        className,
      )}
    >
      <ThemeToggleIcons />
    </Button>
  );
}
