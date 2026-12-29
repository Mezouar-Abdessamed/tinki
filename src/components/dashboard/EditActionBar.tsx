import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface EditActionBarProps {
  dirty: boolean;
  saving?: boolean;
  canSave?: boolean;
  error?: string | null;
  onCancel?: () => void;
  onSave?: () => void;
  saveType?: "button" | "submit";
  saveLabel?: string;
  savingLabel?: string;
  cancelLabel?: string;
  dirtyTitle?: string;
  dirtyDescription?: string;
  cleanTitle?: string;
  cleanDescription?: string;
  cancelDisabled?: boolean;
  extraAction?: ReactNode;
  sticky?: boolean;
  className?: string;
}

/**
 * Shared Save / Cancel action bar for dashboard editor screens.
 * Surfaces live edit status, optional validation errors, and clear
 * primary/secondary actions with full mobile and RTL support.
 */
export function EditActionBar({
  dirty,
  saving = false,
  canSave = true,
  error = null,
  onCancel,
  onSave,
  saveType = "button",
  saveLabel = "Save changes",
  savingLabel = "Saving…",
  cancelLabel = "Cancel",
  dirtyTitle = "Unsaved changes",
  dirtyDescription = "Your edits are not live yet",
  cleanTitle = "All changes saved",
  cleanDescription = "Your public page is up to date",
  cancelDisabled = false,
  extraAction,
  sticky = true,
  className,
}: EditActionBarProps) {
  const showDirtyAccent = dirty && !saving;

  return (
    <div
      className={cn(
        "dash-layer-3 flex flex-col gap-3 rounded-2xl border bg-[var(--dash-layer-3)]/95 px-4 py-3 shadow-lg shadow-slate-950/8 backdrop-blur-md transition-[border-color,box-shadow] duration-200 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-4 dark:shadow-black/35",
        sticky && "sticky bottom-3 z-20",
        error
          ? "border-destructive/45 ring-1 ring-destructive/15"
          : showDirtyAccent
            ? "border-primary/40 ring-1 ring-primary/15"
            : "border-border",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3" aria-live="polite">
        <span
          className={cn(
            "mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
            error
              ? "border-destructive/25 bg-destructive/10 text-destructive"
              : saving
                ? "border-primary/25 bg-primary/10 text-primary"
                : dirty
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  : "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
          )}
          aria-hidden="true"
        >
          {error ? (
            <AlertCircle className="size-4" />
          ) : saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : dirty ? (
            <span className="size-2 rounded-full bg-amber-500" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
        </span>

        <div className="min-w-0">
          {error ? (
            <>
              <p role="alert" className="text-sm font-semibold leading-snug text-destructive">
                {error}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{dirtyDescription}</p>
            </>
          ) : saving ? (
            <>
              <p className="text-sm font-semibold leading-snug text-foreground">Saving changes…</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Please wait while your updates are saved
              </p>
            </>
          ) : dirty ? (
            <>
              <p className="text-sm font-semibold leading-snug text-foreground">{dirtyTitle}</p>
              <p className="mt-1 text-xs text-muted-foreground">{dirtyDescription}</p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold leading-snug text-foreground">{cleanTitle}</p>
              <p className="mt-1 text-xs text-muted-foreground">{cleanDescription}</p>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {extraAction}
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || saving || cancelDisabled}
            onClick={onCancel}
            className="min-h-10 flex-1 gap-2 px-4 sm:flex-none"
          >
            <X className="size-4 shrink-0" aria-hidden="true" />
            <span>{cancelLabel}</span>
          </Button>
        ) : null}
        <Button
          type={saveType}
          onClick={saveType === "button" ? onSave : undefined}
          disabled={!dirty || saving || !canSave}
          className="min-h-10 flex-1 gap-2 px-4 sm:min-w-36 sm:flex-none"
        >
          {saving ? (
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span>{saving ? savingLabel : saveLabel}</span>
        </Button>
      </div>
    </div>
  );
}
