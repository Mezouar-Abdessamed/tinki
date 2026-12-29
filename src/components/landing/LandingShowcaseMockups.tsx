import {
  BarChart3,
  Check,
  Download,
  Eye,
  Globe2,
  Link2,
  MousePointerClick,
  QrCode as QrCodeIcon,
  Share2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import demoProfileAvatar from "@/assets/demo-profile-avatar.jpg";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ExpandingLabel } from "@/components/ExpandingButton";
import { FlipList } from "@/components/FlipList";
import { ProfileCard, type ProfileCardData } from "@/components/ProfileCard";
import { QrCode } from "@/components/QrCode";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { SocialIcon } from "@/components/SocialIcon";
import { TinkiInlineText } from "@/components/TinkiBrand";
import { Button } from "@/components/ui/button";
import type { CustomLink } from "@/lib/custom-links";
import { useLanguage } from "@/lib/i18n";
import {
  ANALYTICS_COUNTRY_MOCK,
  ANALYTICS_PLATFORM_MOCK,
  LANDING_THEME_PRESETS,
  type LandingThemePreset,
} from "@/lib/landing-content";
import { renderQrPng } from "@/lib/qr-render";
import type { QrSettings } from "@/lib/qr-settings";

export const DEMO_URL = "https://tinki.app/abdessamed";

export const demoProfile: ProfileCardData = {
  username: "abdessamed",
  display_name: "MEZOUAR ABDESSAMED",
  bio: "Tinki Founder",
  instagram_url: "https://instagram.com/abdessamed",
  tiktok_url: "https://tiktok.com/@abdessamed",
  linkedin_url: "https://linkedin.com/in/abdessamed",
  github_url: "https://github.com/abdessamed",
  youtube_url: "https://youtube.com/@abdessamed",
  cover_photo_x: 50,
  cover_photo_y: 48,
};

function demoLink(id: string, name: string, icon: string, link_type = "link"): CustomLink {
  return {
    id,
    name,
    icon,
    link_type,
    url: "#",
    enabled: true,
    position: 0,
    profile_id: "demo",
    created_at: "",
    updated_at: "",
  };
}

export const demoLinks: CustomLink[] = [
  demoLink("1", "Portfolio", "portfolio"),
  demoLink("2", "My online shop", "globe"),
  demoLink("3", "Work with me", "email", "email"),
];

export const brandQr: QrSettings = {
  foregroundColor: "#0f1a2b",
  backgroundColor: "#ffffff",
  margin: 2,
  errorCorrection: "H",
  moduleShape: "rounded",
  eyeShape: "leaf",
};

/** Real ProfileCard with demo data, rendered inert so the preview can't navigate. */
export function DemoProfile({ compact = false }: { compact?: boolean }) {
  return (
    <div inert className="pointer-events-none select-none">
      <ProfileCard
        profile={demoProfile}
        avatarUrl={demoProfileAvatar}
        coverUrl="/presets/geometric.svg"
        customLinks={demoLinks}
        compact={compact}
      />
    </div>
  );
}

/** Mirrors the complete public-profile view inside the landing device frames. */
export function DemoPublicProfile({
  compact = false,
  showQrButton = true,
  showCover = true,
  theme = LANDING_THEME_PRESETS[1],
}: {
  compact?: boolean;
  showQrButton?: boolean;
  showCover?: boolean;
  theme?: LandingThemePreset | undefined;
}) {
  const { t } = useLanguage();
  const activeTheme = theme ?? LANDING_THEME_PRESETS[1]!;
  const isGradientCard = activeTheme.cardBg.startsWith("linear-gradient");
  const gradientHexMatches = activeTheme.cardBg.match(/#[0-9a-f]{6}/gi) ?? [];
  const isLightPageBg = activeTheme.id === "minimal";

  const styledProfile: ProfileCardData = {
    ...demoProfile,
    bio: t(demoProfile.bio ?? ""),
    cover_photo_path: showCover ? "/presets/geometric.svg" : null,
    card_background_type: isGradientCard && gradientHexMatches.length >= 2 ? "linear" : "solid",
    card_background_color:
      isGradientCard && gradientHexMatches[0] ? gradientHexMatches[0] : activeTheme.cardBg,
    card_gradient_color: isGradientCard && gradientHexMatches[1] ? gradientHexMatches[1] : null,
    card_gradient_angle: 135,
    social_icon_color: activeTheme.iconColor,
    social_icon_bg_color: activeTheme.iconBgColor,
    name_color: activeTheme.nameColor,
    bio_color: activeTheme.bioColor,
    name_font_family: activeTheme.nameFontFamily,
  };

  const translatedLinks = demoLinks.map((item) => ({
    ...item,
    name: t(item.name),
  }));

  return (
    <div
      inert
      className={`pointer-events-none relative flex w-full flex-col items-center justify-center overflow-hidden bg-background transition-[background] duration-300 select-none ${
        compact
          ? "min-h-[440px] px-2 py-4 sm:min-h-[470px]"
          : "min-h-[480px] px-4 py-8 sm:min-h-[540px] sm:px-8 sm:py-10"
      }`}
      style={{ background: activeTheme.pageBg }}
    >
      <div className={`relative z-10 w-full ${compact ? "max-w-[270px]" : "max-w-sm"}`}>
        {showQrButton && (
          <Button
            variant="outline"
            size="icon"
            tabIndex={-1}
            aria-label={t("Show QR code")}
            className={`absolute z-20 rounded-full border-border/80 bg-surface/92 text-foreground shadow-md backdrop-blur-md ${
              compact ? "start-2 top-2 h-8 w-8" : "start-3 top-3"
            }`}
          >
            <QrCodeIcon className={compact ? "h-4 w-4" : "h-5 w-5"} />
          </Button>
        )}
        <div
          className={`rounded-xl ${
            isLightPageBg ? "[&_.panel]:border-black/10" : "[&_.panel]:border-white/15"
          }`}
        >
          <ProfileCard
            profile={styledProfile}
            avatarUrl={demoProfileAvatar}
            coverUrl={showCover ? "/presets/geometric.svg" : null}
            customLinks={translatedLinks}
            compact={compact}
          />
        </div>
        <p
          className={`mt-4 text-center text-xs ${
            isLightPageBg ? "text-zinc-700" : "text-white/85 drop-shadow-xs"
          }`}
        >
          <TinkiInlineText text={t("Powered by Tinki")} />
        </p>
      </div>
    </div>
  );
}

export function PhoneFrame({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`tactile-card rounded-[2.25rem] border border-border bg-surface p-2 shadow-[0_24px_56px_-22px_rgba(15,23,42,0.18)] dark:shadow-[0_28px_64px_-22px_rgba(0,0,0,0.7)] ${className}`}
    >
      <div className="overflow-hidden rounded-[1.75rem] border border-border/80 bg-background">
        <div className="flex justify-center py-2.5">
          <span className="h-1 w-14 rounded-full bg-foreground/15" />
        </div>
        <div className="px-2.5 pb-3.5">{children}</div>
      </div>
    </div>
  );
}

export function BrowserFrame({
  children,
  url,
  className = "",
}: {
  children: ReactNode;
  url: string;
  className?: string;
}) {
  return (
    <div
      className={`tactile-card overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_28px_64px_-24px_rgba(0,0,0,0.7)] ${className}`}
    >
      <div
        className="flex items-center gap-3 border-b border-border bg-surface px-4 py-2.5"
        dir="ltr"
      >
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
        </div>
        <span className="min-w-0 flex-1 truncate rounded-md border border-border bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
          {url}
        </span>
      </div>
      <div className="bg-background">{children}</div>
    </div>
  );
}

/** Interactive share strip that mirrors the "My Profile" link card. */
export function ShareStrip() {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    let ok = false;
    // Run synchronous execCommand while transient user activation is still live
    // so sandboxed/headless contexts where navigator.clipboard.writeText rejects still copy.
    try {
      const prevActive =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const el = document.createElement("textarea");
      el.value = DEMO_URL;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.top = "0";
      el.style.left = "0";
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
      document.body.appendChild(el);
      el.select();
      ok = document.execCommand("copy");
      document.body.removeChild(el);
      prevActive?.focus({ preventScroll: true });
    } catch {
      ok = false;
    }

    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
    }

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(DEMO_URL);
        if (!ok) {
          setCopied(true);
          if (timerRef.current !== null) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => setCopied(false), 2000);
        }
      } catch {
        // Keep the synchronous execCommand result if modern Clipboard API is denied.
      }
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-1.5 ps-3 text-sm transition-colors hover:border-primary/45">
      <Link2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground" dir="ltr">
        tinki.app/abdessamed
      </span>
      <Button
        type="button"
        size="sm"
        onClick={() => void handleCopy()}
        className="group/expand shrink-0 gap-0 overflow-hidden px-3"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <ExpandingLabel expanded>{copied ? t("Link copied!") : t("Share")}</ExpandingLabel>
      </Button>
    </div>
  );
}

export function DemoQr({
  size = 150,
  settings = brandQr,
}: {
  size?: number;
  settings?: QrSettings;
}) {
  return (
    <div inert className="pointer-events-none max-w-full">
      <QrCode
        value={DEMO_URL}
        username="abdessamed"
        size={size}
        showDownload={false}
        settings={settings}
        avatar={{ url: demoProfileAvatar, fallback: "MEZOUAR ABDESSAMED" }}
      />
    </div>
  );
}

export function QrDownloadRow({ settings = brandQr }: { settings?: QrSettings }) {
  const { t } = useLanguage();
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    if (downloading) return;
    setDownloading(true);
    try {
      const png = await renderQrPng(DEMO_URL, { ...settings, margin: settings.margin + 1 }, 1024, {
        url: demoProfileAvatar,
        fallback: "MEZOUAR ABDESSAMED",
      });
      const link = document.createElement("a");
      link.href = png;
      link.download = "abdessamed-qr.png";
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="tonal"
      size="sm"
      disabled={downloading}
      onClick={() => void handleDownload()}
      className="group/expand gap-2 whitespace-nowrap px-3.5"
    >
      <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{downloading ? t("Preparing…") : t("Download as PNG")}</span>
      <ExpandingLabel expanded={downloading} className="ms-0 font-mono text-[11px] opacity-80">
        {downloading ? "1024px" : "· 1024px"}
      </ExpandingLabel>
    </Button>
  );
}

const weekly = [32, 45, 38, 61, 54, 78, 70];

export function AnalyticsMock() {
  const { t } = useLanguage();
  const [sortBy, setSortBy] = useState<"top" | "alpha">("top");
  const sortTabsRef = useRef<HTMLDivElement>(null);

  const max = Math.max(...weekly);
  const maxPlatform = ANALYTICS_PLATFORM_MOCK[0]!.value;
  const maxCountry = ANALYTICS_COUNTRY_MOCK[0]!.views;
  const stats = [
    { label: "Profile Views", value: "1,284", icon: Eye },
    { label: "Social Clicks", value: "424", icon: MousePointerClick },
    { label: "Custom Link Clicks", value: "167", icon: Link2 },
  ];

  const sortedPlatforms = useMemo(() => {
    const items = [...ANALYTICS_PLATFORM_MOCK];
    if (sortBy === "alpha") {
      items.sort((a, b) => a.label.localeCompare(b.label));
    } else {
      items.sort((a, b) => b.value - a.value);
    }
    return items;
  }, [sortBy]);

  const sortedCountries = useMemo(() => {
    const items = [...ANALYTICS_COUNTRY_MOCK];
    if (sortBy === "alpha") {
      items.sort((a, b) => t(a.name).localeCompare(t(b.name)));
    } else {
      items.sort((a, b) => b.views - a.views);
    }
    return items;
  }, [sortBy, t]);

  return (
    <div className="tactile-card overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_20px_50px_-24px_rgba(15,23,42,0.14)] dark:shadow-[0_24px_56px_-24px_rgba(0,0,0,0.65)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <p className="flex items-center gap-2 font-display text-sm font-semibold">
          <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" /> {t("Dashboard")}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <div
            ref={sortTabsRef}
            role="group"
            aria-label={t("Sort by")}
            className="relative inline-flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5"
          >
            <SlidingIndicator containerRef={sortTabsRef} activeKey={sortBy} variant="layer3" />
            {(
              [
                { key: "top", label: "Top" },
                { key: "alpha", label: "A–Z" },
              ] as const
            ).map((opt) => {
              const active = sortBy === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-indicator-id={opt.key}
                  data-testid={`landing-analytics-sort-${opt.key}`}
                  onClick={() => setSortBy(opt.key)}
                  aria-pressed={active}
                  className={`relative z-10 cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t(opt.label)}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("Sample data")} · {t("Owner visits excluded")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse">
        {stats.map((s) => (
          <div key={s.label} className="p-4 transition-colors hover:bg-secondary/45 sm:p-5">
            <div className="flex items-center justify-between gap-2 text-muted-foreground">
              <p className="truncate text-xs">{t(s.label)}</p>
              <s.icon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">
              <AnimatedNumber value={s.value} triggerOnView duration={760} />
            </p>
          </div>
        ))}
      </div>

      <div className="grid divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0 rtl:md:divide-x-reverse">
        <div className="min-w-0 p-4 sm:p-6">
          <p className="text-xs font-medium text-muted-foreground">{t("Views this week")}</p>
          <div className="mt-4 flex h-24 items-end gap-2" aria-hidden="true">
            {weekly.map((v, i) => (
              <div key={i} className="group/bar flex h-full flex-1 flex-col items-center gap-1.5">
                <div className="relative w-full flex-1">
                  <div
                    className="absolute inset-x-0 bottom-0 rounded-t-sm bg-primary/80 transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/bar:scale-y-105 group-hover/bar:bg-primary"
                    style={{ height: `${(v / max) * 100}%`, transformOrigin: "bottom" }}
                  />
                </div>
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {"MTWTFSS"[i]}
                </span>
              </div>
            ))}
          </div>

          <p className="mt-6 text-xs font-medium text-muted-foreground">
            {t("Clicks by platform")}
          </p>
          <FlipList
            as="ul"
            orderKey={sortedPlatforms.map((p) => p.key)}
            className="mt-3 space-y-2.5"
          >
            {sortedPlatforms.map((p) => (
              <li
                key={p.key}
                data-flip-id={p.key}
                className="flex items-center gap-2.5 rounded-md px-1.5 py-1 text-xs transition-colors hover:bg-secondary/50"
              >
                <SocialIcon platform={p.key} className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="w-16 shrink-0 truncate sm:w-20">{p.label}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${(p.value / maxPlatform) * 100}%` }}
                  />
                </span>
                <span className="w-8 shrink-0 text-end font-mono font-medium tabular-nums">
                  <AnimatedNumber value={p.value} triggerOnView duration={720} />
                </span>
              </li>
            ))}
          </FlipList>
        </div>

        <div className="min-w-0 p-4 sm:p-6">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Globe2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {t("Views by Country")}
          </p>
          <FlipList
            as="ul"
            orderKey={sortedCountries.map((c) => c.code)}
            className="mt-4 space-y-2"
          >
            {sortedCountries.map((country) => (
              <li
                key={country.code}
                data-flip-id={country.code}
                className="relative overflow-hidden rounded-md border border-border bg-background/60 transition-colors hover:border-primary/40"
              >
                <div
                  className="absolute inset-y-0 start-0 bg-primary/10"
                  style={{ width: `${Math.max((country.views / maxCountry) * 100, 8)}%` }}
                  aria-hidden="true"
                />
                <div className="relative flex items-center gap-2.5 px-3 py-2 text-xs">
                  <span className="w-6 shrink-0 font-mono font-semibold text-muted-foreground uppercase tabular-nums">
                    {country.code}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{t(country.name)}</span>
                  <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                    {country.share}
                  </span>
                  <span className="w-9 shrink-0 text-end font-mono font-semibold tabular-nums">
                    <AnimatedNumber value={country.views} triggerOnView duration={720} />
                  </span>
                </div>
              </li>
            ))}
          </FlipList>
        </div>
      </div>
    </div>
  );
}
