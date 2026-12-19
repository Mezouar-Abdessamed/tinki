import { Check, Loader2, Palette } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useWebsiteAppearance } from "@/lib/website-appearance";
import { websiteThemes } from "@/lib/website-theme";
import { useLanguage } from "@/lib/i18n";

export function WebsiteAppearanceSettings() {
  const { saved, active, preview, apply, saving } = useWebsiteAppearance();
  const { t } = useLanguage();
  const changed = saved !== active;
  useEffect(() => () => preview(null), [preview]);
  async function save() {
    try {
      await apply();
      toast.success(t("Website appearance saved"));
    } catch {
      toast.error(t("Could not save the website theme. Please try again."));
    }
  }
  return (
    <section
      aria-labelledby="website-appearance"
      className="grid gap-5 border-b border-border py-8 sm:grid-cols-[170px_minmax(0,1fr)] lg:gap-10"
    >
      <h2
        id="website-appearance"
        className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-tight"
      >
        <Palette className="size-4 shrink-0 text-primary" />
        Website appearance
      </h2>
      <fieldset disabled={saving} className="min-w-0">
        <legend className="text-sm text-muted-foreground">
          Select a theme to preview Tinki. Your public profile stays the same.
        </legend>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {websiteThemes.map(({ id, name }) => (
            <label key={id} className="relative cursor-pointer">
              <input
                className="peer sr-only"
                type="radio"
                name="website-theme"
                value={id}
                checked={active === id}
                onChange={() => preview(id)}
              />
              <span className="block overflow-hidden rounded-xl border border-input p-1 peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring">
                <span
                  data-website-theme={id}
                  aria-hidden="true"
                  className="flex h-20 overflow-hidden rounded-lg border border-border bg-background"
                >
                  <span className="flex w-1/5 flex-col items-center gap-2 border-e border-border bg-sidebar pt-3">
                    <span className="size-2 rounded-full bg-primary" />
                    <span className="size-1.5 rounded-full bg-muted-foreground" />
                    <span className="size-1.5 rounded-full bg-muted-foreground" />
                  </span>
                  <span className="flex flex-1 flex-col gap-2 p-2.5">
                    <span className="h-1 w-2/3 rounded bg-foreground" />
                    <span className="flex flex-1 flex-col justify-between rounded border border-border bg-surface p-1.5">
                      <span className="h-1 w-3/4 rounded bg-muted-foreground" />
                      <span className="h-2 w-1/2 rounded-sm bg-primary" />
                    </span>
                  </span>
                </span>
                <span className="flex min-h-11 items-center justify-between [overflow-wrap:anywhere] gap-1 px-1 py-1 text-xs font-medium">
                  {name}
                  {active === id && (
                    <Check aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  )}
                </span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" onClick={save} disabled={!changed}>
            {saving && <Loader2 className="animate-spin" />}Apply theme
          </Button>
          {changed && (
            <Button type="button" variant="ghost" onClick={() => preview(null)}>
              Cancel preview
            </Button>
          )}
        </div>
      </fieldset>
    </section>
  );
}
