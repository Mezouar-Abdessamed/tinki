import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Info,
  Megaphone,
  MessageSquareReply,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ExpandingButton } from "@/components/ExpandingButton";
import { FlipList } from "@/components/FlipList";
import { useUndo } from "@/components/UndoProvider";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyProfile } from "@/hooks/use-my-profile";
import { useAuth } from "@/lib/auth";
import { isProfileVerified } from "@/lib/early-supporters";
import { isFeedbackAdmin } from "@/lib/feedbacks-logic";
import { useLanguage } from "@/lib/i18n";
import { useNotifications } from "@/lib/notifications";
import {
  categoryLabel,
  formatNotificationDateLabel,
  formatUnreadBadgeCount,
} from "@/lib/notifications-logic";
import { cn } from "@/lib/utils";
import {
  fetchPushConfig,
  getActivePushSubscription,
  getPushEnvironmentStatus,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  type PushEnvironmentStatus,
} from "@/lib/web-push-client";

interface NotificationCenterProps {
  className?: string;
  align?: "start" | "center" | "end";
}

export function NotificationCenter({ className, align = "end" }: NotificationCenterProps) {
  const { user } = useAuth();
  const { profile } = useMyProfile();
  const { lang, t } = useLanguage();
  const userId = user?.id ?? "";
  const {
    notifications,
    unreadCount,
    hasUnread,
    currentState,
    isLoading,
    isError,
    refetch,
    markAllSeen,
    deleteNotification,
    deleteAllNotifications,
    restoreNotificationState,
  } = useNotifications(
    userId,
    profile?.created_at,
    profile ? isProfileVerified(profile) : false,
    Boolean(profile && !isFeedbackAdmin(profile)),
  );
  const { scheduleUndo } = useUndo();

  const [open, setOpen] = useState(false);
  const [sessionUnreadIds, setSessionUnreadIds] = useState<Set<string>>(() => new Set());
  const [restoredId, setRestoredId] = useState<string | null>(null);
  const [pushEnv, setPushEnv] = useState<PushEnvironmentStatus>("unsupported");
  const [pushConfigured, setPushConfigured] = useState(false);
  const [pushPublicKey, setPushPublicKey] = useState<string | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>("default");
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushChecked, setPushChecked] = useState(false);

  useEffect(() => {
    if (!open || !userId || typeof window === "undefined") return;
    let cancelled = false;

    const status = getPushEnvironmentStatus();
    setPushEnv(status);
    if ("Notification" in window) {
      setPushPermission(Notification.permission);
    }

    if (status !== "ready") {
      setPushChecked(true);
      return;
    }

    void Promise.all([fetchPushConfig(), getActivePushSubscription()])
      .then(([cfg, sub]) => {
        if (cancelled) return;
        setPushConfigured(cfg.configured);
        setPushPublicKey(cfg.publicKey);
        setPushSubscribed(Boolean(sub));
        if ("Notification" in window) {
          setPushPermission(Notification.permission);
        }
        setPushChecked(true);
      })
      .catch(() => {
        if (!cancelled) setPushChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [open, userId]);

  async function handleEnablePush() {
    if (!pushPublicKey || pushBusy) return;
    setPushBusy(true);
    try {
      const result = await subscribeToWebPush(pushPublicKey);
      if (result.ok) {
        setPushSubscribed(true);
        setPushPermission("granted");
        toast.success(t("Pop-up notifications enabled"));
      } else if (result.reason === "denied") {
        setPushPermission("denied");
        toast.error(t("Notifications are blocked in your browser settings"));
      } else if (result.reason === "server") {
        toast.error(t(result.message ?? "Could not enable pop-up notifications"));
      }
    } catch {
      toast.error(t("Could not enable pop-up notifications"));
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisablePush() {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      await unsubscribeFromWebPush();
      setPushSubscribed(false);
      toast.success(t("Pop-up notifications turned off"));
    } catch {
      toast.error(t("Could not turn off pop-up notifications"));
    } finally {
      setPushBusy(false);
    }
  }

  function markRestored(id: string) {
    setRestoredId(id);
    window.setTimeout(() => {
      setRestoredId((prev) => (prev === id ? null : prev));
    }, 600);
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      const newlySeen = new Set(notifications.filter((n) => n.isUnread).map((n) => n.id));
      setSessionUnreadIds(newlySeen);
      if (hasUnread) {
        markAllSeen();
      }
    } else {
      setSessionUnreadIds(new Set());
    }
  }

  useEffect(() => {
    if (open && hasUnread) {
      markAllSeen();
    }
  }, [open, hasUnread, markAllSeen]);

  function handleDeleteOne(id: string) {
    const prevState = currentState;
    const target = notifications.find((n) => n.id === id);
    const detail = target
      ? target.category === "reply" && target.title.startsWith("Reply from ")
        ? t("Reply from Tinki team")
        : target.title
      : undefined;
    deleteNotification(id);
    scheduleUndo({
      id: `notif-${id}`,
      label: t("Notification removed"),
      detail,
      onUndo: () => {
        restoreNotificationState(prevState);
        markRestored(id);
        toast.success(t("Notification restored"));
      },
    });
  }

  function handleDeleteAll() {
    const prevState = currentState;
    const count = notifications.length;
    deleteAllNotifications();
    setSessionUnreadIds(new Set());
    scheduleUndo({
      id: "notif-clear-all",
      label: t("All notifications cleared"),
      detail: `${count} ${t("Notifications")}`,
      onUndo: () => {
        restoreNotificationState(prevState);
        toast.success(t("Notifications restored"));
      },
    });
  }

  if (!userId) return null;

  const badgeLabel = formatUnreadBadgeCount(unreadCount);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={hasUnread ? `${t("Notifications")} (${unreadCount})` : t("Notifications")}
          aria-expanded={open}
          data-unread={hasUnread ? "true" : "false"}
          data-unread-count={unreadCount}
          data-testid="notification-center-trigger"
          className={cn("relative shrink-0", className)}
        >
          <Bell
            className={cn("h-4 w-4 transition-transform duration-150", open && "scale-105")}
            aria-hidden="true"
          />
          {badgeLabel ? (
            <span
              data-testid="notifications-unread-dot"
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute -end-1 -top-1 flex h-[18px] min-w-[18px] select-none items-center justify-center whitespace-nowrap rounded-full bg-red-600 text-[10px] font-semibold leading-none tracking-tight text-white tabular-nums ring-2 ring-background",
                badgeLabel.length > 1 && "px-1",
              )}
            >
              {badgeLabel}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={8}
        collisionPadding={12}
        aria-label={t("Notifications")}
        data-testid="notification-center-panel"
        className="w-[min(calc(100vw-1.5rem),24rem)] overflow-hidden rounded-2xl bg-popover/95 p-0 text-popover-foreground shadow-xl backdrop-blur-xl"
      >
        <div className="flex items-center justify-between gap-3 bg-[color-mix(in_oklab,var(--muted)_45%,var(--popover))] px-4 py-3">
          <div className="flex min-w-0 items-baseline gap-2">
            <h2 className="font-display text-sm font-semibold tracking-tight text-foreground">
              Notifications
            </h2>
            {notifications.length > 0 ? (
              <span className="text-xs tabular-nums text-muted-foreground">
                · <AnimatedNumber value={notifications.length} duration={450} />
              </span>
            ) : null}
          </div>

          {notifications.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeleteAll}
              className="h-8 shrink-0 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              Delete all
            </Button>
          ) : null}
        </div>

        {pushChecked && pushEnv === "ios-needs-install" ? (
          <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("On iPhone, tap Share then Add to Home Screen to enable pop-up alerts.")}
            </p>
          </div>
        ) : pushChecked && pushEnv === "ready" && pushConfigured ? (
          <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-muted/30 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              {pushSubscribed ? (
                <BellRing className="size-4 shrink-0 text-primary" aria-hidden="true" />
              ) : pushPermission === "denied" ? (
                <BellOff className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              ) : (
                <Bell className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <p className="truncate text-xs text-muted-foreground">
                {pushPermission === "denied"
                  ? t("Pop-up alerts blocked in settings")
                  : pushSubscribed
                    ? t("Pop-up alerts are on")
                    : t("Get pop-up alerts on this device")}
              </p>
            </div>
            {pushPermission === "denied" ? null : pushSubscribed ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pushBusy}
                onClick={() => void handleDisablePush()}
                data-testid="push-disable-button"
                className="h-8 shrink-0 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {t("Turn off")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pushBusy}
                onClick={() => void handleEnablePush()}
                data-testid="push-enable-button"
                className="h-8 shrink-0 rounded-lg px-3 text-xs font-medium"
              >
                {t(pushBusy ? "Enabling…" : "Enable")}
              </Button>
            )}
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-2 p-2" aria-busy="true">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-xl bg-[color-mix(in_oklab,var(--muted)_38%,transparent)] px-3 py-3"
              >
                <Skeleton className="size-9 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm font-medium text-foreground">Could not load notifications</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Please check your connection and try again.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="px-6 py-10 text-center" data-testid="notifications-empty-state">
            <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">No notifications</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Updates and service notices from Tinki will appear here.
            </p>
          </div>
        ) : (
          <FlipList
            as="ul"
            orderKey={notifications.map((n) => n.id)}
            restoredId={restoredId}
            duration={280}
            aria-label="Notification list"
            className="max-h-[min(65vh,26rem)] space-y-2 overflow-y-auto p-2"
          >
            {notifications.map((item) => {
              const Icon =
                item.category === "update"
                  ? Megaphone
                  : item.category === "issue"
                    ? AlertTriangle
                    : item.category === "reply"
                      ? MessageSquareReply
                      : Info;
              const iconTone =
                item.category === "update" || item.category === "reply"
                  ? "bg-primary/10 text-primary"
                  : item.category === "issue"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-muted text-foreground";
              const isNew = item.isUnread || sessionUnreadIds.has(item.id);
              const dateLabel = formatNotificationDateLabel(item.createdAtMs, lang);
              const displayTitle =
                item.category === "reply" && item.title.startsWith("Reply from ")
                  ? t("Reply from Tinki team")
                  : item.title;

              return (
                <li
                  key={item.id}
                  data-flip-id={item.id}
                  data-testid={`notification-item-${item.id}`}
                  className="flex items-start gap-3 rounded-xl bg-[color-mix(in_oklab,var(--muted)_38%,transparent)] px-3 py-3 transition-colors hover:bg-muted/65"
                >
                  <div
                    className={cn(
                      "mt-1 flex size-9 shrink-0 items-center justify-center rounded-xl",
                      iconTone,
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1 text-start">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span
                        className={cn(
                          item.category === "issue" && "font-medium text-destructive",
                          (item.category === "update" || item.category === "reply") &&
                            "font-medium text-foreground/80",
                        )}
                      >
                        {t(categoryLabel(item.category))}
                      </span>
                      {dateLabel ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{dateLabel}</span>
                        </>
                      ) : null}
                      {isNew ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-primary">New</span>
                        </>
                      ) : null}
                    </div>

                    <p className="mt-1 text-sm font-semibold leading-snug text-foreground">
                      {displayTitle}
                    </p>
                    {item.feedbackExcerpt ? (
                      <p className="mt-1 line-clamp-2 rounded-md bg-muted/60 px-2 py-1 text-[11px] italic text-muted-foreground">
                        “{item.feedbackExcerpt}”
                      </p>
                    ) : null}
                    <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">
                      {item.message}
                    </p>
                  </div>

                  <ExpandingButton
                    variant="destructive"
                    size="sm"
                    icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    label={t("Delete")}
                    onClick={() => handleDeleteOne(item.id)}
                    aria-label={`${t("Delete notification")}: ${item.title}`}
                    className="shrink-0"
                  />
                </li>
              );
            })}
          </FlipList>
        )}
      </PopoverContent>
    </Popover>
  );
}
