import { Loader2 } from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { useLanguage } from "@/lib/i18n";

interface PushNotificationsSettingProps {
  userId: string;
}

export function PushNotificationsSetting({ userId }: PushNotificationsSettingProps) {
  const { t } = useLanguage();
  const { env, configured, permission, subscribed, busy, checked, canToggle, enable, disable } =
    usePushNotifications(userId, Boolean(userId));

  let statusText = t("Get pop-up alerts on this device");
  if (!checked) {
    statusText = t("Checking device support…");
  } else if (env === "ios-needs-install") {
    statusText = t("On iPhone, tap Share then Add to Home Screen to enable pop-up alerts.");
  } else if (env === "unsupported") {
    statusText = t("Pop-up alerts are not supported on this browser.");
  } else if (!configured) {
    statusText = t("Pop-up alerts are not available yet.");
  } else if (permission === "denied") {
    statusText = t("Pop-up alerts blocked in settings");
  } else if (subscribed) {
    statusText = t("Pop-up alerts are on");
  }

  return (
    <div
      data-testid="settings-push-notifications"
      className="dash-card-inner dash-layer-3 flex items-center justify-between gap-4 px-4 py-3"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">{t("Pop-up alerts")}</p>
        <p
          role="status"
          aria-live="polite"
          className="mt-1 flex min-h-5 items-center gap-2 text-xs text-muted-foreground"
        >
          {busy ? (
            <>
              <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden="true" />
              {t(subscribed ? "Turning off…" : "Enabling…")}
            </>
          ) : (
            statusText
          )}
        </p>
      </div>
      <Switch
        className="shrink-0"
        checked={subscribed}
        disabled={!canToggle || busy}
        onCheckedChange={(next) => void (next ? enable() : disable())}
        data-testid="settings-push-toggle"
        aria-label={t("Pop-up alerts")}
      />
    </div>
  );
}
