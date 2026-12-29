import { X } from "lucide-react";
import { lazy, Suspense, useCallback, useRef, useState } from "react";

import {
  HelpChatIconGraphic,
  useHelpChatIcon,
  useHelpChatName,
} from "@/components/dashboard/HelpChatIcon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import type { HelpChatIconId } from "@/lib/help-chat-icons";
import { useLanguage } from "@/lib/i18n";

const loadAccountHelpChatPanel = () => import("@/components/dashboard/AccountHelpChatPanel");
const LazyAccountHelpChatPanel = lazy(loadAccountHelpChatPanel);

function HelpChatPanelFallback({
  displayName,
  iconId,
  onClose,
}: {
  displayName: string;
  iconId: HelpChatIconId;
  onClose: () => void;
}) {
  const { t } = useLanguage();

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-busy="true"
      data-testid="help-chat-panel"
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-surface sm:inset-auto sm:bottom-20 sm:end-5 sm:h-[min(75dvh,44rem)] sm:w-[25rem] sm:rounded-2xl sm:border sm:border-border sm:shadow-xl sm:shadow-slate-950/12 dark:sm:shadow-black/45"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <HelpChatIconGraphic iconId={iconId} className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h2
              dir="auto"
              className="truncate font-display text-sm font-semibold tracking-tight text-foreground"
            >
              {displayName}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {t("Questions about using Tinki")}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground"
          onClick={onClose}
          aria-label={t("Close help chat")}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </header>
      <div className="flex flex-1 flex-col gap-3 px-4 py-5">
        <Skeleton className="h-16 w-4/5 rounded-2xl" />
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-10 rounded-full" />
          <Skeleton className="h-10 rounded-full" />
        </div>
      </div>
    </section>
  );
}

export function AccountHelpChat() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { iconId, setIcon } = useHelpChatIcon(user?.id);
  const { customName, setName } = useHelpChatName(user?.id);
  const displayName = customName || t("Tinki Help");
  const [open, setOpen] = useState(false);
  const [panelMounted, setPanelMounted] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const preloadPanel = useCallback(() => {
    void loadAccountHelpChatPanel();
  }, []);

  const handleClosePanel = useCallback(() => {
    setOpen(false);
    launcherRef.current?.focus();
  }, []);

  return (
    <>
      {panelMounted ? (
        <Suspense
          fallback={
            open ? (
              <HelpChatPanelFallback
                displayName={displayName}
                iconId={iconId}
                onClose={handleClosePanel}
              />
            ) : null
          }
        >
          <LazyAccountHelpChatPanel
            open={open}
            onOpenChange={setOpen}
            onClose={handleClosePanel}
            iconId={iconId}
            setIcon={setIcon}
            customName={customName}
            setName={setName}
            displayName={displayName}
          />
        </Suspense>
      ) : null}

      {/* Fixed Expanding Launcher Pill */}
      <button
        ref={launcherRef}
        type="button"
        onMouseEnter={preloadPanel}
        onFocus={preloadPanel}
        onClick={() => {
          setPanelMounted(true);
          setOpen((current) => !current);
        }}
        aria-expanded={open}
        aria-label={open ? t("Close help chat") : t("Open help chat")}
        title={displayName}
        data-testid="help-chat-launcher"
        className="group/expand fixed bottom-4 end-4 z-40 flex h-12 min-w-12 cursor-pointer items-center justify-center rounded-2xl border border-primary/20 bg-primary px-3 text-primary-foreground shadow-lg shadow-slate-950/15 transition-[transform,filter,box-shadow,padding] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] hover:px-4 hover:brightness-105 active:scale-[0.95] focus-visible:px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:bottom-5 sm:end-5 dark:shadow-black/45"
      >
        {open ? (
          <X className="h-5 w-5 shrink-0" aria-hidden="true" />
        ) : (
          <>
            <HelpChatIconGraphic iconId={iconId} className="h-5 w-5 shrink-0" />
            <span className="ms-0 grid overflow-hidden whitespace-nowrap text-xs font-semibold transition-[grid-template-columns,opacity,margin] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none grid-cols-[0fr] opacity-0 group-hover/expand:ms-2 group-hover/expand:grid-cols-[1fr] group-hover/expand:opacity-100 group-focus-visible/expand:ms-2 group-focus-visible/expand:grid-cols-[1fr] group-focus-visible/expand:opacity-100">
              <span className="overflow-hidden">{displayName}</span>
            </span>
          </>
        )}
      </button>
    </>
  );
}
