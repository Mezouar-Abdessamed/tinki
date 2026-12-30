import { CheckCircle2, Send } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { SlidingIndicator } from "@/components/SlidingIndicator";
import { FeedbackAvatar } from "@/components/dashboard/FeedbackAvatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { submitFeedback } from "@/lib/feedbacks";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
  type FeedbackCategory,
} from "@/lib/feedbacks-logic";
import { useLanguage } from "@/lib/i18n";
import type { Profile } from "@/lib/profiles";
import { cn } from "@/lib/utils";

export function FeedbackSettingsSection({
  profile,
  avatarUrl,
}: {
  profile: Profile;
  avatarUrl: string | null;
}) {
  const { t } = useLanguage();
  const [category, setCategory] = useState<FeedbackCategory>("general");
  const categoryListRef = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const canSubmit = message.trim().length >= FEEDBACK_MESSAGE_MIN && !submitting;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (message.trim().length < FEEDBACK_MESSAGE_MIN) {
      setError("Write at least 3 characters of feedback");
      return;
    }
    setConfirmOpen(true);
  }

  async function confirmSend() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await submitFeedback({
        userId: profile.id,
        username: profile.username,
        displayName: profile.display_name,
        avatarPath: profile.avatar_path,
        category,
        message,
      });
      setConfirmOpen(false);
      setSubmitted(true);
      setMessage("");
      setCategory("general");
      toast.success(t("Feedback sent. Thank you!"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't send feedback";
      setConfirmOpen(false);
      setError(msg);
      toast.error(t(msg));
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div data-testid="feedback-submitted-state" className="dash-card p-6 text-center sm:p-7">
        <CheckCircle2 className="mx-auto size-10 text-emerald-600 dark:text-emerald-400" />
        <h3 className="mt-3 font-display text-base font-semibold text-foreground">
          {t("Thanks for your feedback!")}
        </h3>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          {t("Your review was shared with the Tinki team to help improve the app.")}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-5"
          onClick={() => setSubmitted(false)}
        >
          {t("Send another")}
        </Button>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="dash-card space-y-5 p-5 sm:p-6" noValidate>
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            {t("Share your thoughts about Tinki")}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("Tell us what you love, suggest an idea, or report a bug.")}
          </p>
        </div>

        {/* Category selector */}
        <div
          ref={categoryListRef}
          role="radiogroup"
          aria-label={t("Feedback category")}
          className="relative flex flex-wrap gap-2"
        >
          <SlidingIndicator containerRef={categoryListRef} activeKey={category} variant="pill" />
          {FEEDBACK_CATEGORIES.map((item) => {
            const active = category === item;
            return (
              <button
                key={item}
                type="button"
                role="radio"
                data-indicator-id={item}
                aria-checked={active}
                disabled={submitting}
                onClick={() => setCategory(item)}
                className={cn(
                  "relative z-10 min-h-9 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                  active
                    ? "text-primary"
                    : "dash-card-inner dash-layer-3 text-muted-foreground hover:bg-[var(--dash-layer-3-hover)] hover:text-foreground",
                )}
              >
                {t(FEEDBACK_CATEGORY_LABELS[item])}
              </button>
            );
          })}
        </div>

        {/* Feedback body */}
        <div className="space-y-2">
          <Textarea
            aria-label={t("Your feedback")}
            data-testid="feedback-message-input"
            rows={4}
            maxLength={FEEDBACK_MESSAGE_MAX}
            disabled={submitting}
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              if (error) setError(null);
            }}
            placeholder={t("What's working well? What could we improve?")}
            className="resize-y bg-[var(--dash-layer-3)]"
          />
          <div className="flex items-center justify-between gap-3 text-xs">
            {error ? (
              <p role="alert" className="text-destructive">
                {t(error)}
              </p>
            ) : (
              <span />
            )}
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {message.length}/{FEEDBACK_MESSAGE_MAX}
            </span>
          </div>
        </div>

        {/* Attribution + Submit */}
        <div className="flex flex-col gap-3 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-2))] p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3 text-xs text-muted-foreground">
            <FeedbackAvatar
              fallbackUrl={avatarUrl}
              avatarPath={profile.avatar_path}
              displayName={profile.display_name}
              username={profile.username}
              sizeClass="size-7"
            />
            <span className="truncate">
              {t("Sending as")}{" "}
              <span dir="ltr" className="font-mono font-medium text-foreground">
                @{profile.username}
              </span>
            </span>
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={!canSubmit}
            data-testid="feedback-submit-btn"
            className="h-10 w-full shrink-0 gap-2 px-5 sm:h-9 sm:w-auto"
          >
            <Send className="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
            {t(submitting ? "Sending…" : "Send feedback")}
          </Button>
        </div>
      </form>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !submitting) setConfirmOpen(false);
        }}
      >
        <AlertDialogContent data-testid="feedback-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Send this feedback?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("Review your message before sending it to the Tinki team.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="dash-card-inner dash-well space-y-3 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {t(FEEDBACK_CATEGORY_LABELS[category])}
              </span>
              <span dir="ltr" className="font-mono">
                @{profile.username}
              </span>
            </div>
            <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
              {message.trim()}
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="feedback-confirm-cancel-btn" disabled={submitting}>
              {t("Cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="feedback-confirm-send-btn"
              disabled={submitting}
              onClick={(event) => {
                event.preventDefault();
                void confirmSend();
              }}
            >
              {t(submitting ? "Sending…" : "Confirm & send")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
