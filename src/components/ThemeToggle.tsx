import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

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

  if (showLabel) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={toggleTheme}
        aria-label={label}
        className={cn("h-10 w-full justify-start gap-2.5 rounded-xl", className)}
      >
        <Sun className="hidden h-4 w-4 shrink-0 text-primary dark:block" aria-hidden="true" />
        <Moon className="block h-4 w-4 shrink-0 text-primary dark:hidden" aria-hidden="true" />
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
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn("shrink-0", className)}
    >
      <Sun className="hidden h-4 w-4 text-primary dark:block" aria-hidden="true" />
      <Moon className="block h-4 w-4 text-primary dark:hidden" aria-hidden="true" />
    </Button>
  );
}
