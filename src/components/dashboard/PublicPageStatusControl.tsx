import { useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/lib/i18n";
import {
  publicPageStatusQueryKey,
  savePublicPageStatus,
  usePublicPageStatus,
} from "@/lib/public-page-status";
import {
  computeDisabledUntilMs,
  formatDisabledUntilLabel,
  toLocalDateTimeInputValue,
  type DisableDurationPreset,
} from "@/lib/public-page-status-logic";

const DURATION_OPTIONS: ReadonlyArray<{
  value: DisableDurationPreset;
  label: string;
}> = [
  { value: "indefinite", label: "Until I turn it back on" },
  { value: "1h", label: "1 hour" },
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
  { value: "custom", label: "Custom time" },
];

interface PublicPageStatusControlProps {
  userId: string;
}

export function PublicPageStatusControl({ userId }: PublicPageStatusControlProps) {
  const { lang, t } = useLanguage();
  const queryClient = useQueryClient();
  const statusQuery = usePublicPageStatus(userId);

  const [configuring, setConfiguring] = useState(false);
  const [preset, setPreset] = useState<DisableDurationPreset>("indefinite");
  const [customDateTime, setCustomDateTime] = useState(() =>
    toLocalDateTimeInputValue(Date.now() + 24 * 60 * 60 * 1000),
  );
  const [saving, setSaving] = useState(false);

  const isDisabled = statusQuery.isDisabled;
  const disabledUntilMs = isDisabled ? statusQuery.effectiveStatus.disabledUntil : null;

  async function applyEnable() {
    if (saving || !userId) return;
    setSaving(true);
    try {
      const saved = await savePublicPageStatus(userId, { enabled: true, disabledUntil: null });
      queryClient.setQueryData(publicPageStatusQueryKey(userId), saved);
      setConfiguring(false);
      toast.success(t("Public page enabled"));
    } catch {
      toast.error(t("Could not save. Please try again"));
    } finally {
      setSaving(false);
    }
  }

  async function applyDisable() {
    if (saving || !userId) return;
    const computed = computeDisabledUntilMs(preset, customDateTime);
    if (!computed.ok) {
      toast.error(t(computed.error));
      return;
    }
    setSaving(true);
    try {
      const saved = await savePublicPageStatus(userId, {
        enabled: false,
        disabledUntil: computed.disabledUntil,
      });
      queryClient.setQueryData(publicPageStatusQueryKey(userId), saved);
      setConfiguring(false);
      toast.success(t("Public page disabled"));
    } catch {
      toast.error(t("Could not save. Please try again"));
    } finally {
      setSaving(false);
    }
  }

  function handleSwitchChange(nextChecked: boolean) {
    if (nextChecked) {
      void applyEnable();
    } else {
      setPreset("indefinite");
      setCustomDateTime(toLocalDateTimeInputValue(Date.now() + 24 * 60 * 60 * 1000));
      setConfiguring(true);
    }
  }

  const statusLine = saving
    ? t("Saving…")
    : statusQuery.isLoading
      ? t("Checking status…")
      : isDisabled
        ? disabledUntilMs
          ? `${t("Disabled until")} ${formatDisabledUntilLabel(disabledUntilMs, lang)}`
          : t("Disabled until you turn it back on")
        : t("Visible via your link and QR code");

  return (
    <div
      data-testid="settings-public-page-status"
      className="dash-card-inner dash-layer-3 space-y-3 px-4 py-3"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium">{t("Public page status")}</p>
          <p
            role="status"
            aria-live="polite"
            className="mt-1 flex min-h-5 items-center gap-2 text-xs text-muted-foreground"
          >
            {saving ? (
              <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden="true" />
            ) : null}
            <span>{statusLine}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isDisabled && !configuring ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => {
                if (disabledUntilMs) {
                  setPreset("custom");
                  setCustomDateTime(toLocalDateTimeInputValue(disabledUntilMs));
                } else {
                  setPreset("indefinite");
                }
                setConfiguring(true);
              }}
              className="h-8 px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              <Clock className="me-1 size-3" aria-hidden="true" />
              {t("Change")}
            </Button>
          ) : null}
          <Switch
            className="shrink-0"
            checked={!isDisabled}
            disabled={saving || statusQuery.isLoading}
            onCheckedChange={handleSwitchChange}
            data-testid="settings-public-page-toggle"
            aria-label={t("Enable public page")}
          />
        </div>
      </div>

      <Dialog
        open={configuring}
        onOpenChange={(open) => {
          if (!open && saving) return;
          setConfiguring(open);
        }}
      >
        <DialogContent data-testid="public-page-disable-dialog" className="gap-5 sm:max-w-md">
          <DialogHeader className="items-center gap-2 sm:items-start">
            <div
              className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--destructive)_12%,transparent)] text-destructive"
              aria-hidden="true"
            >
              <Clock className="size-5" />
            </div>
            <DialogTitle className="font-display text-lg leading-snug tracking-tight">
              {t("How long should your public page stay disabled?")}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              {t(
                "Visitors opening your link or scanning your QR code will see that your page is unavailable.",
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DURATION_OPTIONS.map((option) => {
                const active = preset === option.value;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={active ? "tonal" : "outline"}
                    aria-pressed={active}
                    disabled={saving}
                    onClick={() => setPreset(option.value)}
                    data-testid={`disable-duration-${option.value}`}
                    className={`h-10 justify-start rounded-xl px-4 text-xs font-medium ${
                      option.value === "indefinite" ? "sm:col-span-2" : ""
                    }`}
                  >
                    {t(option.label)}
                  </Button>
                );
              })}
            </div>

            {preset === "custom" ? (
              <div className="space-y-2 rounded-2xl bg-[color-mix(in_oklab,var(--dash-layer-1)_50%,var(--dash-layer-2))] p-4">
                <Label htmlFor="public-page-disable-until" className="text-xs font-medium">
                  {t("Re-enable automatically on")}
                </Label>
                <Input
                  id="public-page-disable-until"
                  type="datetime-local"
                  value={customDateTime}
                  min={toLocalDateTimeInputValue(Date.now() + 60_000)}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  disabled={saving}
                  data-testid="disable-custom-datetime"
                  className="rounded-xl"
                />
              </div>
            ) : null}
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={() => setConfiguring(false)}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={() => void applyDisable()}
              data-testid="confirm-disable-public-page"
            >
              {saving ? <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" /> : null}
              {t(saving ? "Saving…" : "Disable page")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
