import { Check, ChevronDown, Languages } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SUPPORTED_LANGUAGES, useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface PublicLanguageMenuProps {
  className?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
}

export function PublicLanguageMenu({
  className,
  align = "end",
  side = "bottom",
}: PublicLanguageMenuProps) {
  const { lang, setLang, t } = useLanguage();
  const currentLanguage =
    SUPPORTED_LANGUAGES.find((item) => item.code === lang) ?? SUPPORTED_LANGUAGES[0]!;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("Language")}
          data-testid="public-language-trigger"
          className={cn(
            "public-layer-3 h-10 gap-2 rounded-xl bg-[var(--public-layer-3)]/90 px-4 text-xs font-medium whitespace-nowrap text-foreground backdrop-blur-md transition-[transform,background-color,color] duration-150 hover:bg-[var(--public-layer-3-hover)] dark:bg-[var(--public-layer-3)]/85 dark:text-white dark:hover:bg-[var(--public-layer-3-hover)]",
            className,
          )}
        >
          <Languages className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span lang={lang} className="truncate">
            {currentLanguage.label}
          </span>
          <ChevronDown className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} side={side} sideOffset={8} className="min-w-44">
        {SUPPORTED_LANGUAGES.map((option) => (
          <DropdownMenuItem
            key={option.code}
            onSelect={() => setLang(option.code)}
            data-testid={`public-lang-${option.code}`}
            className="flex cursor-pointer items-center justify-between gap-3"
          >
            <span lang={option.code}>{option.label}</span>
            {lang === option.code ? (
              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
