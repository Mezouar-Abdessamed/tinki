import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useLanguage } from "@/lib/i18n";
import {
  normalizeVerifiedBadgeColor,
  saveVerifiedBadgeColor,
  useVerifiedBadgeColor,
  VERIFIED_BADGE_COLOR_PRESETS,
  verifiedBadgeColorQueryKey,
} from "@/lib/verified-badge";
import { cn } from "@/lib/utils";

export function VerifiedBadgeColorPicker({ profileId }: { profileId: string }) {
  const queryClient = useQueryClient();
  const { t } = useLanguage();
  const badgeQuery = useVerifiedBadgeColor(profileId);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (badgeQuery.data !== undefined) {
      setSelectedColor(badgeQuery.data);
    }
  }, [badgeQuery.data]);

  const customPickerValue = normalizeVerifiedBadgeColor(selectedColor) ?? "#38BDF8";

  async function commitColor(next: string | null) {
    const normalized = normalizeVerifiedBadgeColor(next);
    const previous = selectedColor;
    setSelectedColor(normalized);
    setSaving(true);
    try {
      const saved = await saveVerifiedBadgeColor(profileId, normalized);
      queryClient.setQueryData(verifiedBadgeColorQueryKey(profileId), saved);
      toast.success(t(saved ? "Verified badge color saved" : "Verified badge color reset"));
    } catch {
      setSelectedColor(previous);
      toast.error(t("Couldn't save verified badge color"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{t("Verified badge color")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Choose the color of your verified badge on your public profile.")}
          </p>
        </div>
        <span
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface"
          aria-label={t("Verified account")}
        >
          <BadgeCheck
            className={cn("size-6 verified-spin", !selectedColor && "text-verified")}
            style={{
              ...(selectedColor ? { color: selectedColor } : null),
              filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.2))",
            }}
          />
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={t("Verified badge color")}
        className="flex flex-wrap items-center gap-2"
      >
        {VERIFIED_BADGE_COLOR_PRESETS.map((preset) => {
          const active =
            preset.color === null
              ? selectedColor === null
              : selectedColor?.toUpperCase() === preset.color.toUpperCase();
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={t(preset.label)}
              title={t(preset.label)}
              disabled={saving}
              onClick={() => void commitColor(preset.color)}
              className={cn(
                "relative flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg border px-2.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                active
                  ? "border-primary ring-2 ring-primary/30"
                  : "border-border hover:border-primary/50",
                preset.color === null ? "bg-background text-foreground" : "w-9 px-0",
              )}
              style={preset.color ? { backgroundColor: preset.color } : undefined}
            >
              {preset.color === null ? (
                t(preset.label)
              ) : active ? (
                <Check
                  className={cn(
                    "size-4",
                    preset.id === "sky" || preset.id === "gold" || preset.id === "pearl"
                      ? "text-slate-900"
                      : "text-white",
                  )}
                  strokeWidth={3}
                />
              ) : null}
            </button>
          );
        })}

        <label
          className="relative flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 focus-within:ring-2 focus-within:ring-ring"
          title={t("Custom color")}
        >
          <input
            type="color"
            aria-label={t("Custom color")}
            value={customPickerValue}
            disabled={saving}
            onChange={(event) => void commitColor(event.target.value)}
            className="size-5 cursor-pointer appearance-none rounded border-0 bg-transparent p-0"
          />
          <span>{t("Custom")}</span>
        </label>
      </div>
    </div>
  );
}
