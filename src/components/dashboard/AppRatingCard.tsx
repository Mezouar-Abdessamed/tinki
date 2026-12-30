import { useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useUndo } from "@/components/UndoProvider";
import { Skeleton } from "@/components/ui/skeleton";
import {
  deleteMyAppRating,
  myAppRatingQueryKey,
  saveMyAppRating,
  useMyAppRating,
} from "@/lib/feedbacks";
import { FEEDBACK_RATING_LABELS, type AppRatingRecord } from "@/lib/feedbacks-logic";
import { useLanguage } from "@/lib/i18n";
import type { Profile } from "@/lib/profiles";
import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5] as const;

export function AppRatingCard({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const { t } = useLanguage();
  const { scheduleUndo, cancelUndo } = useUndo();
  const ratingQuery = useMyAppRating(profile.id);
  const [selected, setSelected] = useState<number>(0);
  const [hovered, setHovered] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const undoId = `app-rating-remove-${profile.id}`;

  useEffect(() => {
    if (ratingQuery.data !== undefined) {
      setSelected(ratingQuery.data?.rating ?? 0);
    }
  }, [ratingQuery.data]);

  const busy = saving || removing;
  const displayed = hovered || selected;
  const activeLabel =
    displayed >= 1 && displayed <= 5
      ? FEEDBACK_RATING_LABELS[displayed as 1 | 2 | 3 | 4 | 5]
      : null;
  const hasSavedRating = Boolean(ratingQuery.data?.rating);

  async function commitRating(value: (typeof STARS)[number]) {
    if (busy || value === ratingQuery.data?.rating) return;
    cancelUndo(undoId);
    const previous = selected;
    setSelected(value);
    setSaving(true);
    try {
      const saved = await saveMyAppRating({
        userId: profile.id,
        username: profile.username,
        displayName: profile.display_name,
        avatarPath: profile.avatar_path,
        rating: value,
        existingCreatedAtMs: ratingQuery.data?.createdAtMs ?? null,
      });
      queryClient.setQueryData<AppRatingRecord | null>(myAppRatingQueryKey(profile.id), saved);
      toast.success(t(hasSavedRating ? "Your rating was updated" : "Thanks for rating Tinki!"));
    } catch {
      setSelected(previous);
      toast.error(t("Couldn't save your rating"));
    } finally {
      setSaving(false);
    }
  }

  function removeRating() {
    if (busy || !hasSavedRating) return;
    const previous = ratingQuery.data ?? null;
    if (!previous) return;
    setSelected(0);
    setHovered(0);
    queryClient.setQueryData<AppRatingRecord | null>(myAppRatingQueryKey(profile.id), null);

    scheduleUndo({
      id: undoId,
      label: t("Your rating was removed"),
      detail: `${previous.rating}/5 · ${t(FEEDBACK_RATING_LABELS[previous.rating as 1 | 2 | 3 | 4 | 5])}`,
      onUndo: () => {
        setSelected(previous.rating);
        queryClient.setQueryData<AppRatingRecord | null>(myAppRatingQueryKey(profile.id), previous);
        toast.success(t("Rating restored"));
      },
      onCommit: async () => {
        setRemoving(true);
        try {
          await deleteMyAppRating(profile.id);
        } catch {
          setSelected(previous.rating);
          queryClient.setQueryData<AppRatingRecord | null>(
            myAppRatingQueryKey(profile.id),
            previous,
          );
          toast.error(t("Couldn't remove your rating"));
        } finally {
          setRemoving(false);
        }
      },
    });
  }

  return (
    <div data-testid="app-rating-card" className="dash-card p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-foreground">{t("Rate Tinki")}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t(
              hasSavedRating
                ? "You can edit your rating anytime by tapping a star."
                : "Give Tinki a star rating. You can change it anytime.",
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
          {ratingQuery.isLoading ? (
            <div className="flex flex-col items-start gap-2 sm:items-end" aria-busy="true">
              <div className="flex items-center gap-2">
                {STARS.map((value) => (
                  <Skeleton key={value} className="size-7 rounded-md" />
                ))}
              </div>
              <Skeleton className="h-3 w-28 rounded-sm" />
            </div>
          ) : (
            <>
              <div
                role="radiogroup"
                aria-label={t("Your rating")}
                className="flex items-center gap-1"
                onMouseLeave={() => setHovered(0)}
              >
                {STARS.map((value) => {
                  const filled = value <= displayed;
                  const label = `${value} / 5 — ${t(FEEDBACK_RATING_LABELS[value])}`;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected === value}
                      aria-label={label}
                      data-testid={`app-rating-star-${value}`}
                      disabled={busy}
                      onMouseEnter={() => setHovered(value)}
                      onFocus={() => setHovered(value)}
                      onBlur={() => setHovered(0)}
                      onClick={() => void commitRating(value)}
                      className="flex size-10 cursor-pointer items-center justify-center rounded-lg transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:size-9"
                    >
                      <Star
                        className={cn(
                          "size-6 transition-colors duration-150",
                          filled
                            ? "fill-amber-400 text-amber-400"
                            : "fill-transparent text-muted-foreground/45",
                        )}
                        strokeWidth={1.75}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:justify-end">
                <p>
                  {saving
                    ? t("Saving…")
                    : removing
                      ? t("Removing…")
                      : activeLabel
                        ? `${selected || displayed}/5 · ${t(activeLabel)}`
                        : t("Tap a star to rate")}
                </p>
                {hasSavedRating ? (
                  <button
                    type="button"
                    data-testid="app-rating-remove-btn"
                    disabled={busy}
                    onClick={() => void removeRating()}
                    className="cursor-pointer font-medium text-muted-foreground underline decoration-muted-foreground/40 underline-offset-2 transition-colors hover:text-destructive hover:decoration-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  >
                    {t("Remove rating")}
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
