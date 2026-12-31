import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useLanguage } from "@/lib/i18n";
import {
  doesPushSubscriptionMatchKey,
  fetchPushConfig,
  getActivePushSubscription,
  getPushEnvironmentStatus,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  type PushEnvironmentStatus,
} from "@/lib/web-push-client";

const PUSH_STATE_EVENT = "tinki:push-subscription-changed";

interface PushChangeDetail {
  subscribed: boolean;
  permission: NotificationPermission;
}

function broadcastPushState(detail: PushChangeDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<PushChangeDetail>(PUSH_STATE_EVENT, { detail }));
}

export function usePushNotifications(userId: string, active = true) {
  const { t } = useLanguage();
  const [env, setEnv] = useState<PushEnvironmentStatus>("unsupported");
  const [configured, setConfigured] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!active || !userId || typeof window === "undefined") return;
    let cancelled = false;

    const status = getPushEnvironmentStatus();
    setEnv(status);
    if ("Notification" in window) {
      setPermission(Notification.permission);
    }

    if (status !== "ready") {
      setChecked(true);
      return;
    }

    void Promise.all([fetchPushConfig(), getActivePushSubscription()])
      .then(async ([cfg, sub]) => {
        if (cancelled) return;
        setConfigured(cfg.configured);
        setPublicKey(cfg.publicKey);

        let isSubscribed = Boolean(sub);
        if (
          sub &&
          cfg.configured &&
          cfg.publicKey &&
          !doesPushSubscriptionMatchKey(sub, cfg.publicKey)
        ) {
          if ("Notification" in window && Notification.permission === "granted") {
            const refreshed = await subscribeToWebPush(cfg.publicKey);
            if (cancelled) return;
            isSubscribed = refreshed.ok;
          } else {
            await sub.unsubscribe().catch(() => false);
            if (cancelled) return;
            isSubscribed = false;
          }
        }

        setSubscribed(isSubscribed);
        if ("Notification" in window) {
          setPermission(Notification.permission);
        }
        setChecked(true);
      })
      .catch(() => {
        if (!cancelled) setChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [active, userId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<PushChangeDetail>;
      if (!custom.detail) return;
      setSubscribed(custom.detail.subscribed);
      setPermission(custom.detail.permission);
    };
    window.addEventListener(PUSH_STATE_EVENT, handleSync);
    return () => window.removeEventListener(PUSH_STATE_EVENT, handleSync);
  }, []);

  const enable = useCallback(async () => {
    if (!publicKey || busy) return;
    setBusy(true);
    try {
      const result = await subscribeToWebPush(publicKey);
      if (result.ok) {
        setSubscribed(true);
        setPermission("granted");
        broadcastPushState({ subscribed: true, permission: "granted" });
        toast.success(t("Pop-up notifications enabled"));
      } else if (result.reason === "denied") {
        setPermission("denied");
        broadcastPushState({ subscribed: false, permission: "denied" });
        toast.error(t("Notifications are blocked in your browser settings"));
      } else if (result.reason === "server") {
        toast.error(t(result.message ?? "Could not enable pop-up notifications"));
      } else if (result.reason === "auth" || result.reason === "unsupported") {
        toast.error(t("Could not enable pop-up notifications"));
      }
    } catch {
      toast.error(t("Could not enable pop-up notifications"));
    } finally {
      setBusy(false);
    }
  }, [busy, publicKey, t]);

  const disable = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      await unsubscribeFromWebPush();
      const nextPerm =
        typeof window !== "undefined" && "Notification" in window
          ? Notification.permission
          : permission;
      setSubscribed(false);
      setPermission(nextPerm);
      broadcastPushState({ subscribed: false, permission: nextPerm });
      toast.success(t("Pop-up notifications turned off"));
    } catch {
      toast.error(t("Could not turn off pop-up notifications"));
    } finally {
      setBusy(false);
    }
  }, [busy, permission, t]);

  return {
    env,
    configured,
    permission,
    subscribed,
    busy,
    checked,
    canToggle: checked && env === "ready" && configured && permission !== "denied",
    enable,
    disable,
  };
}
