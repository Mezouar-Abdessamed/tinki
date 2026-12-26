import {
  Bot,
  Check,
  Compass,
  LifeBuoy,
  MessageCircleHeart,
  MessageCircleQuestion,
  MessageSquareText,
  Sparkles,
  WandSparkles,
} from "lucide-react";
import { useCallback, useEffect, useState, type ComponentType } from "react";

import { TinkiBotIcon, TinkiHelpIcon } from "@/components/dashboard/TinkiChatSvgs";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DEFAULT_HELP_CHAT_ICON,
  getHelpChatIconLabel,
  getHelpChatIconStorageKey,
  getHelpChatNameStorageKey,
  HELP_CHAT_ICON_CHANGE_EVENT,
  HELP_CHAT_ICON_OPTIONS,
  HELP_CHAT_NAME_CHANGE_EVENT,
  readStoredHelpChatIcon,
  readStoredHelpChatName,
  writeStoredHelpChatIcon,
  writeStoredHelpChatName,
  type HelpChatIconId,
} from "@/lib/help-chat-icons";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type HelpChatIconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

const ICON_COMPONENTS: Record<HelpChatIconId, HelpChatIconComponent> = {
  "tinki-help": TinkiHelpIcon,
  "tinki-bot": TinkiBotIcon,
  "help-bubble": MessageCircleQuestion,
  bot: Bot,
  sparkle: Sparkles,
  chat: MessageSquareText,
  heart: MessageCircleHeart,
  compass: Compass,
  lifebuoy: LifeBuoy,
  wand: WandSparkles,
};

export function HelpChatIconGraphic({
  iconId,
  className,
}: {
  iconId: HelpChatIconId;
  className?: string;
}) {
  const Icon = ICON_COMPONENTS[iconId] ?? TinkiHelpIcon;
  return <Icon className={className} aria-hidden="true" />;
}

export function useHelpChatIcon(userId?: string | null) {
  const storageKey = getHelpChatIconStorageKey(userId);
  const [state, setState] = useState<{ iconId: HelpChatIconId; hasChosen: boolean }>(() =>
    typeof window === "undefined"
      ? { iconId: DEFAULT_HELP_CHAT_ICON, hasChosen: false }
      : readStoredHelpChatIcon(window.localStorage, userId),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    setState(readStoredHelpChatIcon(window.localStorage, userId));

    const handleChange = (event: Event) => {
      const custom = event as CustomEvent<{ storageKey?: string }>;
      if (custom.detail?.storageKey && custom.detail.storageKey !== storageKey) return;
      setState(readStoredHelpChatIcon(window.localStorage, userId));
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key && event.key !== storageKey) return;
      setState(readStoredHelpChatIcon(window.localStorage, userId));
    };

    window.addEventListener(HELP_CHAT_ICON_CHANGE_EVENT, handleChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(HELP_CHAT_ICON_CHANGE_EVENT, handleChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [storageKey, userId]);

  const setIcon = useCallback(
    (next: HelpChatIconId) => {
      const saved = writeStoredHelpChatIcon(
        typeof window === "undefined" ? null : window.localStorage,
        next,
        userId,
      );
      setState({ iconId: saved, hasChosen: true });
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(HELP_CHAT_ICON_CHANGE_EVENT, { detail: { storageKey } }),
        );
      }
      return saved;
    },
    [storageKey, userId],
  );

  return {
    iconId: state.iconId,
    hasChosen: state.hasChosen,
    setIcon,
  };
}

export function useHelpChatName(userId?: string | null) {
  const storageKey = getHelpChatNameStorageKey(userId);
  const [customName, setCustomName] = useState<string>(() =>
    typeof window === "undefined" ? "" : readStoredHelpChatName(window.localStorage, userId),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    setCustomName(readStoredHelpChatName(window.localStorage, userId));

    const handleChange = (event: Event) => {
      const custom = event as CustomEvent<{ storageKey?: string }>;
      if (custom.detail?.storageKey && custom.detail.storageKey !== storageKey) return;
      setCustomName(readStoredHelpChatName(window.localStorage, userId));
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key && event.key !== storageKey) return;
      setCustomName(readStoredHelpChatName(window.localStorage, userId));
    };

    window.addEventListener(HELP_CHAT_NAME_CHANGE_EVENT, handleChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(HELP_CHAT_NAME_CHANGE_EVENT, handleChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [storageKey, userId]);

  const setName = useCallback(
    (next: string) => {
      const saved = writeStoredHelpChatName(
        typeof window === "undefined" ? null : window.localStorage,
        next,
        userId,
      );
      setCustomName(saved);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(HELP_CHAT_NAME_CHANGE_EVENT, { detail: { storageKey } }),
        );
      }
      return saved;
    },
    [storageKey, userId],
  );

  return {
    customName,
    setName,
  };
}

export function HelpChatIconGrid({
  value,
  onChange,
  className,
}: {
  value: HelpChatIconId;
  onChange: (iconId: HelpChatIconId) => void;
  className?: string;
}) {
  const { t } = useLanguage();

  return (
    <div
      role="radiogroup"
      aria-label={t("Help chat icon")}
      className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-5", className)}
    >
      {HELP_CHAT_ICON_OPTIONS.map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            data-testid={`help-chat-icon-option-${option.id}`}
            onClick={() => onChange(option.id)}
            className={cn(
              "relative flex min-h-[4.75rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-xs font-medium transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-reduce:transition-none",
              selected
                ? "border-primary bg-primary/8 text-primary"
                : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-secondary/60",
            )}
          >
            {selected && (
              <span
                aria-hidden="true"
                className="absolute end-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
            )}
            <HelpChatIconGraphic iconId={option.id} className="h-5 w-5 shrink-0" />
            <span className="max-w-full text-center leading-tight">{t(option.label)}</span>
          </button>
        );
      })}
    </div>
  );
}

interface HelpChatIconPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedIconId: HelpChatIconId;
  mode: "onboarding" | "settings";
  onConfirm: (iconId: HelpChatIconId) => void;
  onKeepDefault?: () => void;
}

export function HelpChatIconPickerDialog({
  open,
  onOpenChange,
  selectedIconId,
  mode,
  onConfirm,
  onKeepDefault,
}: HelpChatIconPickerDialogProps) {
  const { t } = useLanguage();
  const [draftIconId, setDraftIconId] = useState<HelpChatIconId>(selectedIconId);

  useEffect(() => {
    if (open) {
      setDraftIconId(selectedIconId);
    }
  }, [open, selectedIconId]);

  const isOnboarding = mode === "onboarding";
  const previewLabel = getHelpChatIconLabel(draftIconId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid={isOnboarding ? "help-chat-icon-onboarding" : "help-chat-icon-settings-dialog"}
        className="max-w-lg rounded-2xl border-border bg-surface p-5 sm:p-6"
      >
        <DialogHeader className="text-start">
          <div className="mb-2 flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary text-primary-foreground shadow-md shadow-slate-950/15 dark:shadow-black/40">
              <HelpChatIconGraphic iconId={draftIconId} className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="font-display text-lg font-semibold tracking-tight text-foreground">
                {t(isOnboarding ? "Choose your chatbot icon" : "Change your chatbot icon")}
              </DialogTitle>
              <p className="mt-0.5 text-xs font-medium text-muted-foreground">{t(previewLabel)}</p>
            </div>
          </div>
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            {t(
              isOnboarding
                ? "Pick a look for your help assistant. You can change this anytime in Chatbot settings."
                : "Pick a look for your help assistant. Your choice updates everywhere right away.",
            )}
          </DialogDescription>
        </DialogHeader>

        <HelpChatIconGrid value={draftIconId} onChange={setDraftIconId} />

        <DialogFooter className="gap-2 pt-1 sm:gap-2">
          {isOnboarding ? (
            <Button
              type="button"
              variant="ghost"
              data-testid="help-chat-icon-keep-default"
              onClick={() => onKeepDefault?.()}
            >
              {t("Keep default")}
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("Cancel")}
            </Button>
          )}
          <Button
            type="button"
            data-testid="help-chat-icon-save"
            onClick={() => onConfirm(draftIconId)}
          >
            {t(isOnboarding ? "Use this icon" : "Save icon")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
