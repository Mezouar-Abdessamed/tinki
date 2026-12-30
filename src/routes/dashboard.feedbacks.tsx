import { useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ExternalLink,
  MessageSquareQuote,
  RefreshCw,
  Reply,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ExpandingButton } from "@/components/ExpandingButton";
import { FlipList } from "@/components/FlipList";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { useUndo } from "@/components/UndoProvider";
import { AdminAnnouncementComposer } from "@/components/dashboard/AdminAnnouncementComposer";
import { FeedbackAvatar } from "@/components/dashboard/FeedbackAvatar";
import { triggerPushNotification } from "@/lib/web-push-client";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useMyProfile } from "@/hooks/use-my-profile";
import {
  ADMIN_FEEDBACK_REPLIES_QUERY_KEY,
  ADMIN_FEEDBACKS_QUERY_KEY,
  deleteFeedback,
  deleteFeedbackReply,
  saveFeedbackReply,
  useAdminAppRatings,
  useAdminFeedbackReadState,
  useAdminFeedbackReplies,
  useAdminFeedbacks,
} from "@/lib/feedbacks";
import {
  computeRatingSummary,
  countNewFeedbacks,
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_REPLY_MAX,
  filterAndSortFeedbacks,
  filterAndSortRatings,
  formatFeedbackDate,
  isFeedbackAdmin,
  type AppRatingRecord,
  type FeedbackCategory,
  type FeedbackRecord,
  type FeedbackReplyRecord,
  type FeedbackSortOption,
  type RatingSortOption,
} from "@/lib/feedbacks-logic";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/feedbacks")({
  head: () => ({
    meta: [
      { title: "Feedbacks — Tinki" },
      { name: "description", content: "Review user ratings and app feedback." },
      { property: "og:title", content: "Feedbacks — Tinki" },
      { property: "og:description", content: "Review user ratings and app feedback." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FeedbacksPage,
});

const LONG_MESSAGE_THRESHOLD = 220;

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const iconClass = size === "md" ? "size-5" : "size-3.5";
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => {
        const filled = value <= Math.round(rating);
        return (
          <Star
            key={value}
            aria-hidden="true"
            className={cn(
              iconClass,
              filled
                ? "fill-amber-400 text-amber-400"
                : "fill-transparent text-muted-foreground/35",
            )}
            strokeWidth={1.75}
          />
        );
      })}
    </span>
  );
}

function RatingRow({ item, locale }: { item: AppRatingRecord; locale: string }) {
  const dateLabel = formatFeedbackDate(item.updatedAtMs, locale);
  const displayName = item.displayName || item.username;
  return (
    <li
      data-flip-id={item.userId}
      className="flex items-center justify-between gap-3 rounded-lg bg-[var(--dash-layer-3)] px-3 py-3"
    >
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/$username"
          params={{ username: item.username }}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`@${item.username}`}
        >
          <FeedbackAvatar
            avatarPath={item.avatarPath}
            displayName={item.displayName}
            username={item.username}
            sizeClass="size-9"
          />
        </Link>
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
            <Link
              to="/$username"
              params={{ username: item.username }}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="inline-flex items-center gap-1 font-mono text-xs text-primary hover:underline"
            >
              @{item.username}
              <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
            </Link>
          </div>
          {dateLabel ? (
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">{dateLabel}</p>
          ) : null}
        </div>
      </div>
      <div className="shrink-0">
        <StarRow rating={item.rating} />
      </div>
    </li>
  );
}

function FeedbackRow({
  item,
  reply,
  adminUserId,
  locale,
  onDeleteRequest,
  onReplySaved,
  onReplyDeleteRequest,
}: {
  item: FeedbackRecord;
  reply: FeedbackReplyRecord | null;
  adminUserId: string;
  locale: string;
  onDeleteRequest: (item: FeedbackRecord) => void;
  onReplySaved: (saved: FeedbackReplyRecord) => void;
  onReplyDeleteRequest: (feedbackId: string, reply: FeedbackReplyRecord) => void;
}) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [savingReply, setSavingReply] = useState(false);

  const isLong = item.message.length > LONG_MESSAGE_THRESHOLD;
  const dateLabel = formatFeedbackDate(item.createdAtMs, locale);
  const replyDateLabel = reply
    ? formatFeedbackDate(reply.updatedAtMs || reply.createdAtMs, locale)
    : "";
  const displayName = item.displayName || item.username;

  function openComposer() {
    setDraft(reply?.message ?? "");
    setReplyError(null);
    setComposerOpen(true);
  }

  function closeComposer() {
    if (savingReply) return;
    setComposerOpen(false);
    setReplyError(null);
  }

  async function submitReply(event: React.FormEvent) {
    event.preventDefault();
    if (savingReply) return;
    setReplyError(null);
    const trimmed = draft.trim();
    if (!trimmed) {
      setReplyError("Write a reply first");
      return;
    }
    setSavingReply(true);
    try {
      const saved = await saveFeedbackReply({
        feedback: item,
        senderId: adminUserId,
        message: trimmed,
        existing: reply,
      });
      onReplySaved(saved);
      setComposerOpen(false);
      toast.success(t("Reply sent"));
      void triggerPushNotification("feedback_reply", saved.feedbackId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't send reply";
      setReplyError(msg);
      toast.error(t(msg));
    } finally {
      setSavingReply(false);
    }
  }

  function handleDeleteReply() {
    if (!reply) return;
    setComposerOpen(false);
    onReplyDeleteRequest(item.id, reply);
  }

  return (
    <article
      data-flip-id={item.id}
      data-testid={`feedback-review-${item.id}`}
      className="dash-card p-5 sm:p-6"
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <Link
          to="/$username"
          params={{ username: item.username }}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`@${item.username}`}
        >
          <FeedbackAvatar
            avatarPath={item.avatarPath}
            displayName={item.displayName}
            username={item.username}
            sizeClass="size-10 sm:size-11"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
                <Link
                  to="/$username"
                  params={{ username: item.username }}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="inline-flex items-center gap-1 font-mono text-xs text-primary transition-colors hover:underline"
                >
                  @{item.username}
                  <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                {dateLabel ? (
                  <>
                    <span className="tabular-nums">{dateLabel}</span>
                    <span aria-hidden="true">·</span>
                  </>
                ) : null}
                <span>{t(FEEDBACK_CATEGORY_LABELS[item.category])}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid={`feedback-reply-btn-${item.id}`}
                onClick={openComposer}
                className="h-9 gap-2 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Reply className="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
                <span className="hidden sm:inline">{t(reply ? "Edit reply" : "Reply")}</span>
              </Button>
              <ExpandingButton
                variant="destructive"
                size="sm"
                icon={<Trash2 className="size-4" aria-hidden="true" />}
                label={t("Delete")}
                aria-label={`${t("Delete")} @${item.username}`}
                onClick={() => onDeleteRequest(item)}
              />
            </div>
          </div>

          <p
            className={cn(
              "mt-3 max-w-[68ch] whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90",
              isLong && !expanded && "line-clamp-4",
            )}
          >
            {item.message}
          </p>

          {isLong ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-2 cursor-pointer text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t(expanded ? "Less" : "More")}
            </button>
          ) : null}

          {reply && !composerOpen ? (
            <div
              data-testid={`feedback-reply-display-${item.id}`}
              className="mt-4 max-w-[64ch] space-y-2 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-3))] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-foreground">{t("Your reply")}</span>
                  {replyDateLabel ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{replyDateLabel}</span>
                    </>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={openComposer}
                    className="cursor-pointer font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("Edit reply")}
                  </button>
                  <button
                    type="button"
                    data-testid={`feedback-reply-delete-btn-${item.id}`}
                    onClick={handleDeleteReply}
                    className="cursor-pointer font-medium text-muted-foreground hover:text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("Delete reply")}
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-line break-words text-sm leading-relaxed text-foreground/85">
                {reply.message}
              </p>
            </div>
          ) : null}

          {composerOpen ? (
            <form
              onSubmit={(e) => void submitReply(e)}
              data-testid={`feedback-reply-form-${item.id}`}
              className="mt-4 max-w-[64ch] space-y-3 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-3))] p-4"
              noValidate
            >
              <p className="text-xs text-muted-foreground">
                {t("Reply to")}{" "}
                <span dir="ltr" className="font-mono font-medium text-foreground">
                  @{item.username}
                </span>
              </p>
              <Textarea
                aria-label={`${t("Reply to")} @${item.username}`}
                data-testid={`feedback-reply-input-${item.id}`}
                rows={3}
                maxLength={FEEDBACK_REPLY_MAX}
                disabled={savingReply}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (replyError) setReplyError(null);
                }}
                placeholder={t("Write a reply (only this user will see it as a notification)…")}
                className="resize-y bg-background text-sm"
                autoFocus
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {replyError ? (
                  <p role="alert" className="text-destructive">
                    {t(replyError)}
                  </p>
                ) : (
                  <span className="tabular-nums text-muted-foreground">
                    {draft.length}/{FEEDBACK_REPLY_MAX}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={savingReply}
                    onClick={closeComposer}
                    className="h-8 px-3 text-xs"
                  >
                    {t("Cancel")}
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    data-testid={`feedback-reply-send-btn-${item.id}`}
                    disabled={savingReply || draft.trim().length < 1}
                    className="h-8 gap-2 px-4 text-xs"
                  >
                    <Send className="size-3 rtl:-scale-x-100" aria-hidden="true" />
                    {t(savingReply ? "Sending…" : reply ? "Update reply" : "Send reply")}
                  </Button>
                </div>
              </div>
            </form>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function FeedbacksPage() {
  const { profile } = useMyProfile();
  const { lang, t } = useLanguage();
  const queryClient = useQueryClient();
  const { scheduleUndo, cancelUndo } = useUndo();
  const isAdmin = isFeedbackAdmin(profile);
  const ratingsQuery = useAdminAppRatings(isAdmin);
  const feedbacksQuery = useAdminFeedbacks(isAdmin);
  const repliesQuery = useAdminFeedbackReplies(isAdmin);
  const {
    lastSeenAt: feedbackLastSeenAt,
    isFetched: feedbackReadStateFetched,
    markFeedbacksSeen,
  } = useAdminFeedbackReadState(profile?.id, isAdmin);

  const [ratingFilter, setRatingFilter] = useState<(1 | 2 | 3 | 4 | 5) | null>(null);
  const [ratingSort, setRatingSort] = useState<RatingSortOption>("newest");
  const [showRatingsList, setShowRatingsList] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<FeedbackCategory | "all">("all");
  const [feedbackSort, setFeedbackSort] = useState<FeedbackSortOption>("newest");
  const [restoredFeedbackId, setRestoredFeedbackId] = useState<string | null>(null);
  const categoryFilterRef = useRef<HTMLDivElement>(null);

  function markRestoredFeedback(id: string) {
    setRestoredFeedbackId(id);
    window.setTimeout(() => {
      setRestoredFeedbackId((prev) => (prev === id ? null : prev));
    }, 600);
  }

  const allRatings = useMemo(() => ratingsQuery.data ?? [], [ratingsQuery.data]);
  const ratingSummary = useMemo(() => computeRatingSummary(allRatings), [allRatings]);
  const visibleRatings = useMemo(
    () =>
      filterAndSortRatings(allRatings, {
        rating: ratingFilter,
        sort: ratingSort,
      }),
    [allRatings, ratingFilter, ratingSort],
  );

  const allFeedbacks = useMemo(() => feedbacksQuery.data ?? [], [feedbacksQuery.data]);
  const visibleFeedbacks = useMemo(
    () =>
      filterAndSortFeedbacks(allFeedbacks, {
        category: categoryFilter,
        sort: feedbackSort,
      }),
    [allFeedbacks, categoryFilter, feedbackSort],
  );

  useEffect(() => {
    if (!isAdmin || !feedbacksQuery.isSuccess || !feedbackReadStateFetched) return;
    if (countNewFeedbacks(allFeedbacks, feedbackLastSeenAt) > 0) {
      markFeedbacksSeen(allFeedbacks);
    }
  }, [
    allFeedbacks,
    feedbackLastSeenAt,
    feedbackReadStateFetched,
    feedbacksQuery.isSuccess,
    isAdmin,
    markFeedbacksSeen,
  ]);

  const repliesByFeedbackId = useMemo(() => {
    const map = new Map<string, FeedbackReplyRecord>();
    for (const r of repliesQuery.data ?? []) {
      map.set(r.feedbackId, r);
    }
    return map;
  }, [repliesQuery.data]);

  function handleReplySaved(saved: FeedbackReplyRecord) {
    cancelUndo(`feedback-reply-del-${saved.feedbackId}`);
    queryClient.setQueryData<FeedbackReplyRecord[]>(ADMIN_FEEDBACK_REPLIES_QUERY_KEY, (prev) => {
      const rest = (prev ?? []).filter((r) => r.feedbackId !== saved.feedbackId);
      return [...rest, saved];
    });
  }

  function handleReplyDeleteRequest(feedbackId: string, prevReply: FeedbackReplyRecord) {
    queryClient.setQueryData<FeedbackReplyRecord[]>(ADMIN_FEEDBACK_REPLIES_QUERY_KEY, (prev) =>
      (prev ?? []).filter((r) => r.feedbackId !== feedbackId),
    );
    scheduleUndo({
      id: `feedback-reply-del-${feedbackId}`,
      label: t("Reply deleted"),
      detail: prevReply.message,
      onUndo: () => {
        queryClient.setQueryData<FeedbackReplyRecord[]>(
          ADMIN_FEEDBACK_REPLIES_QUERY_KEY,
          (prev) => {
            const rest = (prev ?? []).filter((r) => r.feedbackId !== feedbackId);
            return [...rest, prevReply];
          },
        );
        toast.success(t("Reply restored"));
      },
      onCommit: async () => {
        try {
          await deleteFeedbackReply(feedbackId);
        } catch {
          queryClient.setQueryData<FeedbackReplyRecord[]>(
            ADMIN_FEEDBACK_REPLIES_QUERY_KEY,
            (prev) => {
              const rest = (prev ?? []).filter((r) => r.feedbackId !== feedbackId);
              return [...rest, prevReply];
            },
          );
          toast.error(t("Couldn't delete reply"));
        }
      },
    });
  }

  function handleDeleteFeedback(target: FeedbackRecord) {
    const prevFeedbacks =
      queryClient.getQueryData<FeedbackRecord[]>(ADMIN_FEEDBACKS_QUERY_KEY) ?? [];
    const prevIndex = prevFeedbacks.findIndex((item) => item.id === target.id);
    const prevReply = repliesByFeedbackId.get(target.id) ?? null;

    cancelUndo(`feedback-reply-del-${target.id}`);
    queryClient.setQueryData<FeedbackRecord[]>(ADMIN_FEEDBACKS_QUERY_KEY, (prev) =>
      (prev ?? []).filter((item) => item.id !== target.id),
    );
    queryClient.setQueryData<FeedbackReplyRecord[]>(ADMIN_FEEDBACK_REPLIES_QUERY_KEY, (prev) =>
      (prev ?? []).filter((item) => item.feedbackId !== target.id),
    );

    scheduleUndo({
      id: `feedback-del-${target.id}`,
      label: t("Feedback deleted"),
      detail: `@${target.username}`,
      onUndo: () => {
        queryClient.setQueryData<FeedbackRecord[]>(ADMIN_FEEDBACKS_QUERY_KEY, (prev) => {
          const current = prev ?? [];
          if (current.some((item) => item.id === target.id)) return current;
          const next = [...current];
          next.splice(Math.max(0, Math.min(prevIndex, next.length)), 0, target);
          return next;
        });
        if (prevReply) {
          queryClient.setQueryData<FeedbackReplyRecord[]>(
            ADMIN_FEEDBACK_REPLIES_QUERY_KEY,
            (prev) => {
              const rest = (prev ?? []).filter((r) => r.feedbackId !== target.id);
              return [...rest, prevReply];
            },
          );
        }
        markRestoredFeedback(target.id);
        toast.success(t("Feedback restored"));
      },
      onCommit: async () => {
        try {
          await deleteFeedback(target.id);
        } catch {
          queryClient.setQueryData<FeedbackRecord[]>(ADMIN_FEEDBACKS_QUERY_KEY, (prev) => {
            const current = prev ?? [];
            if (current.some((item) => item.id === target.id)) return current;
            const next = [...current];
            next.splice(Math.max(0, Math.min(prevIndex, next.length)), 0, target);
            return next;
          });
          if (prevReply) {
            queryClient.setQueryData<FeedbackReplyRecord[]>(
              ADMIN_FEEDBACK_REPLIES_QUERY_KEY,
              (prev) => {
                const rest = (prev ?? []).filter((r) => r.feedbackId !== target.id);
                return [...rest, prevReply];
              },
            );
          }
          toast.error(t("Couldn't delete feedback"));
        }
      },
    });
  }

  function refreshAll() {
    void ratingsQuery.refetch();
    void feedbacksQuery.refetch();
    void repliesQuery.refetch();
  }

  if (!profile) return null;

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <ShieldAlert className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
        <h1 className="mt-4 font-display text-xl font-semibold text-foreground">
          {t("This page isn't available")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Only the workspace owner can view user feedback.")}
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/dashboard">
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
            {t("Back to dashboard")}
          </Link>
        </Button>
      </div>
    );
  }

  const isRefreshing = ratingsQuery.isFetching || feedbacksQuery.isFetching;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("Feedbacks")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("App ratings and written suggestions sent by Tinki users.")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRefreshing}
          onClick={refreshAll}
          className="h-9 shrink-0 gap-2 whitespace-nowrap"
        >
          <RefreshCw
            className={cn("size-3.5", isRefreshing && "animate-spin")}
            aria-hidden="true"
          />
          {t("Refresh")}
        </Button>
      </header>

      <AdminAnnouncementComposer />

      {/* Section 1: Separate App Ratings (one editable rating per user) */}
      <section aria-labelledby="ratings-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2
            id="ratings-heading"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("App ratings")}
          </h2>
          {allRatings.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowRatingsList((prev) => !prev)}
              className="cursor-pointer text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t(showRatingsList ? "Hide raters" : "Show raters")}
            </button>
          ) : null}
        </div>

        {ratingsQuery.isLoading ? (
          <div className="grid gap-6 dash-card p-5 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-center sm:gap-10 sm:p-7">
            <div className="flex flex-col items-center gap-3 sm:items-start">
              <Skeleton className="h-12 w-24 rounded-lg" />
              <div className="flex gap-1">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <Skeleton key={idx} className="size-5 rounded-sm" />
                ))}
              </div>
              <Skeleton className="h-3 w-20 rounded-sm" />
            </div>
            <div className="space-y-3">
              {["76%", "52%", "28%", "16%", "10%"].map((barWidth, n) => (
                <div key={n} className="flex items-center gap-3">
                  <Skeleton className="h-3 w-3 shrink-0 rounded-xs" />
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                    <Skeleton className="h-full rounded-full" style={{ width: barWidth }} />
                  </div>
                  <Skeleton className="h-3 w-8 shrink-0 rounded-xs" />
                </div>
              ))}
            </div>
          </div>
        ) : ratingsQuery.isError ? (
          <div role="alert" className="dash-card p-6 text-center">
            <p className="text-sm font-medium text-foreground">{t("Couldn't load ratings")}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => void ratingsQuery.refetch()}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              {t("Try again")}
            </Button>
          </div>
        ) : allRatings.length === 0 ? (
          <div className="dash-card px-6 py-10 text-center">
            <Star className="mx-auto size-8 text-muted-foreground/60" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-foreground">{t("No ratings yet")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Each user can leave one editable star rating from Feedback & Review.")}
            </p>
          </div>
        ) : (
          <div className="dash-card p-5 sm:p-7">
            <div className="grid gap-6 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-center sm:gap-10">
              <div className="flex flex-col items-center text-center sm:items-start sm:text-start">
                <p className="font-display text-5xl font-bold leading-none tracking-tight tabular-nums text-foreground">
                  <AnimatedNumber value={ratingSummary.average} decimals={1} useGrouping={false} />
                </p>
                <div className="mt-3">
                  <StarRow rating={ratingSummary.average} size="md" />
                </div>
                <p className="mt-2 text-xs tabular-nums text-muted-foreground">
                  <AnimatedNumber value={ratingSummary.total} />{" "}
                  {t(ratingSummary.total === 1 ? "rating" : "ratings")}
                </p>
              </div>

              <div className="space-y-2">
                {ratingSummary.distribution.map((bucket) => {
                  const active = ratingFilter === bucket.rating;
                  return (
                    <button
                      key={bucket.rating}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setRatingFilter((prev) => {
                          const next = prev === bucket.rating ? null : bucket.rating;
                          if (next !== null) setShowRatingsList(true);
                          return next;
                        });
                      }}
                      className={cn(
                        "group flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active ? "bg-primary/[0.08]" : "hover:bg-muted/60",
                      )}
                    >
                      <span className="w-3 shrink-0 text-end font-medium tabular-nums text-foreground">
                        {bucket.rating}
                      </span>
                      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full origin-start rounded-full bg-amber-400 transition-transform duration-200"
                          style={{ width: `${bucket.percent}%` }}
                        />
                      </span>
                      <span className="w-8 shrink-0 text-end tabular-nums text-muted-foreground">
                        <AnimatedNumber value={bucket.count} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {showRatingsList ? (
              <div className="mt-5 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_45%,var(--dash-layer-2))] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {visibleRatings.length}{" "}
                      {t(visibleRatings.length === 1 ? "rating" : "ratings")}
                    </span>
                    {ratingFilter !== null ? (
                      <button
                        type="button"
                        onClick={() => setRatingFilter(null)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-amber-400/14 px-2 py-1 text-xs font-medium text-foreground"
                      >
                        {ratingFilter}
                        <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                        <X className="size-3" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  <Select
                    value={ratingSort}
                    onValueChange={(value) => setRatingSort(value as RatingSortOption)}
                  >
                    <SelectTrigger className="h-8 w-auto min-w-[144px]" aria-label={t("Sort")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newest">{t("Newest")}</SelectItem>
                      <SelectItem value="highest">{t("Highest rated")}</SelectItem>
                      <SelectItem value="lowest">{t("Lowest rated")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {visibleRatings.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    {t("No ratings match this star filter")}
                  </p>
                ) : (
                  <FlipList
                    as="ul"
                    orderKey={[
                      ratingSort,
                      ratingFilter ?? "all",
                      ...visibleRatings.map((item) => item.userId),
                    ]}
                    duration={280}
                    className="space-y-2"
                  >
                    {visibleRatings.map((item) => (
                      <RatingRow key={item.userId} item={item} locale={lang} />
                    ))}
                  </FlipList>
                )}
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Section 2: Written Feedbacks (no star ratings) */}
      <section aria-labelledby="feedback-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="feedback-list-heading"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("Written feedback")}
            {allFeedbacks.length > 0 ? (
              <span className="ms-2 text-sm font-normal tabular-nums text-muted-foreground">
                · <AnimatedNumber value={allFeedbacks.length} />
              </span>
            ) : null}
          </h2>
        </div>

        {feedbacksQuery.isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="dash-card flex items-start gap-4 p-5 sm:p-6">
                <Skeleton className="size-11 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-4 w-28 rounded-md" />
                        <Skeleton className="h-3 w-20 rounded-sm" />
                      </div>
                      <Skeleton className="h-3 w-36 rounded-sm" />
                    </div>
                    <div className="flex items-center gap-1">
                      <Skeleton className="h-9 w-20 rounded-lg" />
                      <Skeleton className="size-9 rounded-lg" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-full rounded-md" />
                  <Skeleton className="h-4 w-4/5 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        ) : feedbacksQuery.isError ? (
          <div role="alert" className="dash-card p-8 text-center">
            <h3 className="font-display text-base font-semibold text-foreground">
              {t("Couldn't load feedbacks")}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Please check your connection and try again.")}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() => void feedbacksQuery.refetch()}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {t("Try again")}
            </Button>
          </div>
        ) : allFeedbacks.length === 0 ? (
          <div className="dash-card px-6 py-14 text-center">
            <MessageSquareQuote
              className="mx-auto size-10 text-muted-foreground/70"
              aria-hidden="true"
            />
            <h3 className="mt-4 font-display text-base font-semibold text-foreground">
              {t("No feedbacks yet")}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {t(
                "When users submit feedback from Feedback & Review, their messages will show up here.",
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                ref={categoryFilterRef}
                role="tablist"
                aria-label={t("Filter by category")}
                className="relative flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:flex-wrap sm:pb-0 [&::-webkit-scrollbar]:hidden"
              >
                <SlidingIndicator
                  containerRef={categoryFilterRef}
                  activeKey={categoryFilter}
                  variant="pill"
                />
                <button
                  type="button"
                  role="tab"
                  data-indicator-id="all"
                  aria-selected={categoryFilter === "all"}
                  aria-pressed={categoryFilter === "all"}
                  onClick={() => setCategoryFilter("all")}
                  className={cn(
                    "relative z-10 min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    categoryFilter === "all"
                      ? "text-primary"
                      : "dash-layer-2 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t("All")}
                </button>
                {FEEDBACK_CATEGORIES.map((item) => {
                  const active = categoryFilter === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      role="tab"
                      data-indicator-id={item}
                      aria-selected={active}
                      aria-pressed={active}
                      onClick={() => setCategoryFilter(item)}
                      className={cn(
                        "relative z-10 min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "text-primary"
                          : "dash-layer-2 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {t(FEEDBACK_CATEGORY_LABELS[item])}
                    </button>
                  );
                })}
              </div>

              <Select
                value={feedbackSort}
                onValueChange={(value) => setFeedbackSort(value as FeedbackSortOption)}
              >
                <SelectTrigger
                  className="h-9 w-full min-w-[144px] sm:w-auto"
                  aria-label={t("Sort")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">{t("Newest")}</SelectItem>
                  <SelectItem value="oldest">{t("Oldest")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {visibleFeedbacks.length === 0 ? (
              <div className="dash-card px-6 py-12 text-center">
                <p className="text-sm font-medium text-foreground">
                  {t("No feedbacks match your filters")}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => setCategoryFilter("all")}
                >
                  {t("Clear filters")}
                </Button>
              </div>
            ) : (
              <FlipList
                orderKey={[
                  categoryFilter,
                  feedbackSort,
                  ...visibleFeedbacks.map((item) => item.id),
                ]}
                restoredId={restoredFeedbackId}
                duration={300}
                className="space-y-4"
              >
                {visibleFeedbacks.map((item) => (
                  <FeedbackRow
                    key={item.id}
                    item={item}
                    reply={repliesByFeedbackId.get(item.id) ?? null}
                    adminUserId={profile.id}
                    locale={lang}
                    onDeleteRequest={handleDeleteFeedback}
                    onReplySaved={handleReplySaved}
                    onReplyDeleteRequest={handleReplyDeleteRequest}
                  />
                ))}
              </FlipList>
            )}
          </>
        )}
      </section>
    </div>
  );
}
