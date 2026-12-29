import { RotateCcw, Undo2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useLanguage } from "@/lib/i18n";
import {
  createUndoQueue,
  type UndoEntrySnapshot,
  type UndoScheduleInput,
} from "@/lib/spring-motion";
import { cn } from "@/lib/utils";

interface UndoContextValue {
  scheduleUndo: (input: UndoScheduleInput) => string;
  undoById: (id: string) => void;
  dismissUndo: (id: string) => void;
  cancelUndo: (id: string) => void;
  flushPendingUndos: () => void;
}

const NOOP_CONTEXT: UndoContextValue = {
  scheduleUndo: (input) => {
    void input.onCommit?.();
    return input.id ?? "noop";
  },
  undoById: () => {},
  dismissUndo: () => {},
  cancelUndo: () => {},
  flushPendingUndos: () => {},
};

const UndoContext = createContext<UndoContextValue>(NOOP_CONTEXT);

export function useUndo() {
  return useContext(UndoContext);
}

function UndoProgressBar({ entry }: { entry: UndoEntrySnapshot }) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;

    const updateProgress = () => {
      if (entry.paused) {
        const fraction = Math.max(0, Math.min(1, entry.remainingMs / entry.durationMs));
        el.style.transform = `scaleX(${fraction})`;
        return false;
      }
      const elapsed = Math.max(0, Date.now() - entry.lastResumedAt);
      const left = Math.max(0, entry.remainingMs - elapsed);
      const fraction = Math.max(0, Math.min(1, left / entry.durationMs));
      el.style.transform = `scaleX(${fraction})`;
      return left > 0;
    };

    const keepRunning = updateProgress();
    if (!keepRunning) return;

    let rafId = 0;
    const tick = () => {
      if (updateProgress()) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [entry.durationMs, entry.lastResumedAt, entry.paused, entry.remainingMs]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] overflow-hidden bg-foreground/8 dark:bg-white/10">
      <div
        ref={barRef}
        className={cn(
          "h-full w-full origin-start rounded-full transition-colors duration-150",
          entry.paused ? "bg-amber-500/80" : "bg-primary",
        )}
        style={{ transform: "scaleX(1)" }}
      />
    </div>
  );
}

export function UndoProvider({ children }: { children: ReactNode }) {
  const queue = useMemo(() => createUndoQueue(), []);
  const entries = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const { t, dir } = useLanguage();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleUnload = () => {
      queue.flushAll();
    };
    window.addEventListener("pagehide", handleUnload);
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("pagehide", handleUnload);
      window.removeEventListener("beforeunload", handleUnload);
      queue.flushAll();
    };
  }, [queue]);

  // Global Cmd/Ctrl+Z shortcut when an Undo item is active and user isn't typing in a field
  useEffect(() => {
    if (entries.length === 0 || typeof window === "undefined") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
        ) {
          return;
        }
        const topEntry = queue.getSnapshot()[0];
        if (!topEntry) return;
        e.preventDefault();
        queue.undo(topEntry.id);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [entries.length, queue]);

  const scheduleUndo = useCallback((input: UndoScheduleInput) => queue.schedule(input), [queue]);
  const undoById = useCallback((id: string) => queue.undo(id), [queue]);
  const dismissUndo = useCallback((id: string) => queue.dismiss(id), [queue]);
  const cancelUndo = useCallback((id: string) => queue.cancel(id), [queue]);
  const flushPendingUndos = useCallback(() => queue.flushAll(), [queue]);

  const contextValue = useMemo<UndoContextValue>(
    () => ({
      scheduleUndo,
      undoById,
      dismissUndo,
      cancelUndo,
      flushPendingUndos,
    }),
    [cancelUndo, dismissUndo, flushPendingUndos, scheduleUndo, undoById],
  );

  return (
    <UndoContext.Provider value={contextValue}>
      {children}

      <div
        dir={dir}
        role="region"
        aria-live="polite"
        aria-label={t("Undo")}
        data-testid="undo-dock"
        className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center justify-end gap-2 px-4 sm:bottom-6"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {entries.map((entry) => (
            <motion.div
              key={entry.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.95 }}
              transition={{
                type: "spring",
                stiffness: 420,
                damping: 32,
                mass: 0.85,
              }}
              onPointerEnter={() => queue.pause(entry.id)}
              onPointerLeave={() => queue.resume(entry.id)}
              onFocusCapture={() => queue.pause(entry.id)}
              onBlurCapture={() => queue.resume(entry.id)}
              data-testid={`undo-item-${entry.id}`}
              className={cn(
                "pointer-events-auto relative flex w-full max-w-md items-center justify-between gap-3 overflow-hidden rounded-2xl border px-4 py-3 text-sm shadow-xl backdrop-blur-xl",
                "border-border/90 bg-popover/95 text-popover-foreground",
                "dark:border-white/14 dark:bg-[color-mix(in_oklab,var(--dash-layer-3)_92%,black)]",
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1 text-start">
                  <p className="truncate text-sm font-medium leading-tight text-foreground">
                    {entry.label}
                  </p>
                  {entry.detail ? (
                    <p className="mt-1 truncate text-xs leading-tight text-muted-foreground">
                      {entry.detail}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-testid={`undo-action-${entry.id}`}
                  onClick={() => queue.undo(entry.id)}
                  className="group inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-2xs transition-[background-color,box-shadow] hover:bg-primary/92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Undo2
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-rotate-12 rtl:scale-x-[-1] rtl:group-hover:rotate-12"
                    aria-hidden="true"
                  />
                  <span>{entry.undoLabel ?? t("Undo")}</span>
                </button>
                <button
                  type="button"
                  aria-label={t("Dismiss")}
                  onClick={() => queue.dismiss(entry.id)}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <UndoProgressBar entry={entry} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </UndoContext.Provider>
  );
}
