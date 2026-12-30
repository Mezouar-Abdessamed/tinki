import { useEffect, useMemo, useRef, useState } from "react";
import { Ban, Check, Search, X } from "lucide-react";

import { FlipList } from "@/components/FlipList";
import { ProfileIconGlyph } from "@/components/ProfilePatternLayer";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getProfileIconById,
  getProfileIconPackForId,
  PROFILE_ICON_PACKS,
  PROFILE_PATTERN_ICONS,
  PROFILE_PATTERN_TINTS,
  type ProfileIconId,
  type ProfileIconPackId,
} from "@/lib/profile-icon-packs";
import { cn } from "@/lib/utils";

export function ProfileIconPackPicker({
  iconId,
  iconColor,
  onSelectIcon,
  onSelectColor,
}: {
  iconId: ProfileIconId | null;
  iconColor: string | null;
  onSelectIcon: (next: ProfileIconId | null) => void;
  onSelectColor: (next: string | null) => void;
}) {
  const [activePack, setActivePack] = useState<ProfileIconPackId>(() =>
    getProfileIconPackForId(iconId),
  );
  const [query, setQuery] = useState("");
  const tablistRef = useRef<HTMLDivElement>(null);

  // Follow the saved icon's pack when hydrated asynchronously after first mount.
  useEffect(() => {
    if (iconId) {
      setActivePack(getProfileIconPackForId(iconId));
    }
  }, [iconId]);

  const currentPack =
    PROFILE_ICON_PACKS.find((pack) => pack.id === activePack) ?? PROFILE_ICON_PACKS[0]!;
  const selectedIcon = getProfileIconById(iconId);
  const customPickerValue = iconColor && /^#[0-9a-f]{6}$/i.test(iconColor) ? iconColor : "#38BDF8";

  const trimmedQuery = query.trim().toLowerCase();
  const visibleIcons = useMemo(() => {
    if (!trimmedQuery) return currentPack.icons;
    return PROFILE_PATTERN_ICONS.filter(
      (icon) =>
        icon.label.toLowerCase().includes(trimmedQuery) ||
        icon.id.toLowerCase().includes(trimmedQuery) ||
        icon.pack.toLowerCase().includes(trimmedQuery),
    );
  }, [currentPack, trimmedQuery]);

  return (
    <section aria-labelledby="profile-icons-heading" className="dash-card min-w-0 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="profile-icons-heading"
            className="font-display text-lg font-semibold tracking-tight"
          >
            Profile icons
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick an icon pack glyph to float softly around your avatar on your public card.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {selectedIcon ? (
            <span
              className="dash-card-inner inline-flex h-10 w-10 items-center justify-center bg-primary/14 text-primary"
              title={selectedIcon.label}
              aria-label={selectedIcon.label}
            >
              <ProfileIconGlyph iconId={selectedIcon.id} className="h-5 w-5" />
            </span>
          ) : null}
          {selectedIcon ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelectIcon(null)}
              className="min-h-10"
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              None
            </Button>
          ) : null}
        </div>
      </div>

      {/* Compact search across all 8 packs (369 icons) */}
      <div className="relative mt-4">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search icons…"
          aria-label="Search icons"
          className="h-10 ps-9 pe-9"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear"
            className="absolute end-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Telegram-style scrollable pack selector tabs */}
      {!trimmedQuery ? (
        <div
          ref={tablistRef}
          role="tablist"
          aria-label="Icon packs"
          className="relative mt-4 flex gap-2 overflow-x-auto rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_45%,var(--dash-layer-2))] p-2"
        >
          <SlidingIndicator containerRef={tablistRef} activeKey={currentPack.id} variant="pill" />
          {PROFILE_ICON_PACKS.map((pack) => {
            const isActive = pack.id === currentPack.id;
            const packContainsSelection = selectedIcon?.pack === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                role="tab"
                data-indicator-id={pack.id}
                aria-selected={isActive}
                onClick={() => setActivePack(pack.id)}
                className={cn(
                  "relative z-10 inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm",
                  isActive
                    ? "text-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <ProfileIconGlyph
                  iconId={pack.coverIcon}
                  className={cn("h-4 w-4 shrink-0", isActive && "text-primary")}
                />
                <span>{pack.label}</span>
                {packContainsSelection && !isActive ? (
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Scrollable monochrome icon grid — compact Telegram bottom-sheet feel */}
      {visibleIcons.length > 0 ? (
        <FlipList
          orderKey={`${activePack}:${trimmedQuery}`}
          duration={240}
          role={trimmedQuery ? "group" : "tabpanel"}
          aria-label={trimmedQuery ? "Search results" : currentPack.label}
          className="mt-4 grid max-h-72 grid-cols-5 gap-2 overflow-y-auto pe-1 sm:grid-cols-6"
        >
          {visibleIcons.map((icon) => {
            const active = selectedIcon?.id === icon.id;
            return (
              <button
                key={icon.id}
                data-flip-id={icon.id}
                type="button"
                aria-label={icon.label}
                title={icon.label}
                aria-pressed={active}
                onClick={() => onSelectIcon(active ? null : icon.id)}
                className={cn(
                  "dash-card-inner dash-layer-3 group relative flex aspect-square min-h-11 w-full cursor-pointer items-center justify-center transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "bg-primary/14 text-primary shadow-2xs"
                    : "text-foreground/85 hover:bg-[var(--dash-layer-3-hover)] hover:text-foreground",
                )}
                style={active && iconColor ? { color: iconColor } : undefined}
              >
                <ProfileIconGlyph
                  iconId={icon.id}
                  className="h-7 w-7 transition-transform duration-150 group-hover:scale-110"
                />
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute end-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </FlipList>
      ) : (
        <div className="dash-well mt-4 flex h-28 items-center justify-center rounded-xl text-sm text-muted-foreground">
          No icons match
        </div>
      )}

      {/* Optional tint color control */}
      {selectedIcon ? (
        <div className="mt-5 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-2))] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-sm font-medium">Icon tint</Label>
            <span className="font-mono text-xs text-muted-foreground">
              {iconColor ? iconColor.toUpperCase() : "Auto"}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {PROFILE_PATTERN_TINTS.map((swatch) => {
              const isSelected =
                swatch.color === null
                  ? iconColor === null
                  : iconColor?.toUpperCase() === swatch.color.toUpperCase();
              return (
                <button
                  key={swatch.id}
                  type="button"
                  title={swatch.label}
                  aria-label={swatch.label}
                  aria-pressed={isSelected}
                  onClick={() => onSelectColor(swatch.color)}
                  className={cn(
                    "relative flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-medium transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    isSelected
                      ? "ring-2 ring-primary ring-offset-2 ring-offset-[var(--dash-layer-2)]"
                      : "hover:brightness-95 dark:hover:brightness-110",
                    swatch.color === null ? "dash-layer-3 text-foreground" : "w-9 px-0",
                  )}
                  style={swatch.color ? { backgroundColor: swatch.color } : undefined}
                >
                  {swatch.color === null ? (
                    swatch.label
                  ) : isSelected ? (
                    <Check
                      className={cn(
                        "h-4 w-4",
                        swatch.id === "white" ||
                          swatch.id === "amber" ||
                          swatch.id === "sky" ||
                          swatch.id === "mint"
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
              className="dash-layer-3 relative flex h-9 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-medium text-foreground transition-colors hover:bg-[var(--dash-layer-3-hover)] focus-within:ring-2 focus-within:ring-ring"
              title="Custom color"
            >
              <input
                type="color"
                aria-label="Custom icon tint"
                value={customPickerValue}
                onChange={(event) => onSelectColor(event.target.value.toUpperCase())}
                className="h-5 w-5 cursor-pointer appearance-none rounded bg-transparent p-0"
              />
              <span>Custom</span>
            </label>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex items-center justify-end">
        <a
          href="/icons/profile-packs/CREDITS.txt"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Icon credits
        </a>
      </div>
    </section>
  );
}
