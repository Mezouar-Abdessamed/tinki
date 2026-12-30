import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Bell,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Languages,
  Monitor,
  Moon,
  Palette,
  QrCode,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PublicPageStatusControl } from "@/components/dashboard/PublicPageStatusControl";
import { PushNotificationsSetting } from "@/components/dashboard/PushNotificationsSetting";
import { QrButtonVisibility } from "@/components/dashboard/QrButtonVisibility";
import { PublicLinkDisplay } from "@/components/dashboard/ShareProfileCard";
import { VerifiedBadgeColorPicker } from "@/components/dashboard/VerifiedBadgeColorPicker";
import { WatermarkToggle } from "@/components/dashboard/WatermarkToggle";
import { ExpandingLabel } from "@/components/ExpandingButton";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth";
import { isProfileVerified } from "@/lib/early-supporters";
import { useMyProfile } from "@/hooks/use-my-profile";
import { useProfileShareUrl } from "@/hooks/use-profile-share-url";
import { SUPPORTED_LANGUAGES, useLanguage } from "@/lib/i18n";
import {
  ACCENT_COLOR_OPTIONS,
  DEFAULT_ACCENT_COLOR,
  useTheme,
  type ThemePreference,
} from "@/lib/theme";
import { getThemeTransitionOriginFromEvent } from "@/lib/theme-utils";

export const Route = createFileRoute("/dashboard/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Tinki" },
      {
        name: "description",
        content: "Control your language, theme, public page options, and account preferences.",
      },
      { property: "og:title", content: "Settings — Tinki" },
      {
        property: "og:description",
        content: "Control your language, theme, public page options, and account preferences.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const SECTIONS = [
  {
    to: "/dashboard/customize",
    label: "Customize profile",
    desc: "Colors, fonts and backgrounds of your public page",
    icon: Palette,
  },
  {
    to: "/dashboard/customize-qr-code",
    label: "Customize QR Code",
    desc: "Colors and shapes of your QR code",
    icon: QrCode,
  },
] as const;

function SettingsPage() {
  const { user } = useAuth();
  const { profile, avatarUrl, refetch } = useMyProfile();
  const { lang, setLang, t } = useLanguage();
  const { theme, resolvedTheme, accent, setTheme, setAccent } = useTheme();
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const { url, shareUrl } = useProfileShareUrl(profile);

  if (!profile) return null;

  const THEME_OPTIONS: ReadonlyArray<{
    value: ThemePreference;
    label: string;
    icon: typeof Sun;
  }> = [
    { value: "light", label: "Light mode", icon: Sun },
    { value: "dark", label: "Dark mode", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
      toast.success(t("Link copied!"));
    } catch {
      toast.error(t("Couldn't copy the link"));
    }
  }

  return (
    <TooltipProvider>
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="pb-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Settings
          </h1>
        </header>

        <section
          aria-labelledby="settings-account"
          className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10"
        >
          <h2
            id="settings-account"
            className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-tight"
          >
            <UserRound className="size-4 text-muted-foreground" />
            Account overview
          </h2>
          <div className="min-w-0 space-y-5">
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={profile.display_name || profile.username}
                  className="size-11 shrink-0 rounded-full object-cover"
                />
              ) : (
                <UserRound className="dash-layer-3 size-11 shrink-0 rounded-full p-3 text-muted-foreground" />
              )}
              <dl className="min-w-0 text-sm">
                <dt className="text-xs text-muted-foreground">Username</dt>
                <dd className="mt-1 break-all font-mono font-medium" dir="ltr">
                  @{profile.username}
                </dd>
              </dl>
            </div>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="mt-1 break-all font-mono text-xs sm:text-sm" dir="ltr">
                  {user?.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Public link</dt>
                <dd className="dash-card-inner dash-layer-3 mt-2 flex items-center gap-2 py-1 ps-4 pe-2">
                  <PublicLinkDisplay url={url} username={profile.username} className="flex-1" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="group/expand h-9 min-w-9 shrink-0 px-2"
                        onClick={() => void copyLink()}
                        aria-label={t(copied ? "Copied" : "Copy Link")}
                      >
                        {copied ? <Check className="text-primary" /> : <Copy />}
                        <ExpandingLabel expanded={copied} className="text-xs font-medium">
                          {t(copied ? "Link copied!" : "Copy Link")}
                        </ExpandingLabel>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t(copied ? "Copied" : "Copy Link")}</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button asChild size="icon" variant="ghost" className="size-9 shrink-0">
                        <Link
                          to="/$username"
                          params={{ username: profile.username }}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t("Open page")}
                        >
                          <ExternalLink />
                        </Link>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Open page</TooltipContent>
                  </Tooltip>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section
          aria-labelledby="settings-appearance"
          className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10"
        >
          <h2
            id="settings-appearance"
            className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-tight"
          >
            <Sun className="size-4 text-muted-foreground" />
            Appearance
          </h2>
          <div className="min-w-0 space-y-5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = theme === option.value;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant={active ? "tonal" : "outline"}
                    onClick={(event) =>
                      setTheme(option.value, getThemeTransitionOriginFromEvent(event))
                    }
                    aria-pressed={active}
                    className={`h-auto min-h-11 min-w-0 gap-2 whitespace-normal px-3 py-2 text-sm ${
                      active
                        ? "font-medium"
                        : "dash-layer-3 bg-[var(--dash-layer-3)] dark:bg-[var(--dash-layer-3)] dark:hover:bg-[var(--dash-layer-3-hover)]"
                    }`}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{option.label}</span>
                    <span className="ms-auto size-4 shrink-0">
                      {active ? <Check className="size-4" aria-hidden="true" /> : null}
                    </span>
                  </Button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_45%,var(--dash-layer-2))] p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{t("Accent color")}</p>
                {accent !== DEFAULT_ACCENT_COLOR && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={(event) =>
                      setAccent(DEFAULT_ACCENT_COLOR, getThemeTransitionOriginFromEvent(event))
                    }
                    data-testid="settings-accent-reset"
                    className="h-8 px-3 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {t("Reset")}
                  </Button>
                )}
              </div>
              <div
                role="radiogroup"
                aria-label={t("Accent color")}
                className="grid grid-cols-2 gap-3 sm:grid-cols-4"
              >
                {ACCENT_COLOR_OPTIONS.map((option) => {
                  const active = accent === option.id;
                  const swatch = resolvedTheme === "dark" ? option.darkSwatch : option.lightSwatch;
                  const swatchInk = resolvedTheme === "dark" ? option.darkInk : option.lightInk;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`settings-accent-${option.id}`}
                      onClick={(event) =>
                        setAccent(option.id, getThemeTransitionOriginFromEvent(event))
                      }
                      className={`dash-card-inner dash-layer-3 group flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 text-start transition-[background-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none ${
                        active ? "bg-primary/14 dark:bg-primary/18" : ""
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: swatch, color: swatchInk }}
                        className="flex size-7 shrink-0 items-center justify-center rounded-full shadow-xs ring-1 ring-inset ring-black/10 dark:ring-white/15"
                      >
                        {active ? <Check className="size-3.5" strokeWidth={2.75} /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {t(option.label)}
                        </span>
                        {option.tone === "light" && (
                          <span className="block truncate text-[11px] leading-tight text-muted-foreground">
                            {t("Light")}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="settings-language"
          className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10"
        >
          <h2
            id="settings-language"
            className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-tight"
          >
            <Languages className="size-4 text-muted-foreground" />
            Language
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {SUPPORTED_LANGUAGES.map(({ code, label }) => (
              <Button
                key={code}
                type="button"
                variant={lang === code ? "tonal" : "outline"}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`h-auto min-h-11 min-w-0 gap-2 whitespace-normal px-2 py-2 text-sm ${
                  lang === code
                    ? "font-medium"
                    : "dash-layer-3 bg-[var(--dash-layer-3)] dark:bg-[var(--dash-layer-3)] dark:hover:bg-[var(--dash-layer-3-hover)]"
                }`}
              >
                <span className="size-4 shrink-0">
                  {lang === code ? <Check className="size-4" aria-hidden="true" /> : null}
                </span>
                <span lang={code}>{label}</span>
              </Button>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="settings-notifications"
          className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10"
        >
          <h2
            id="settings-notifications"
            className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-tight"
          >
            <Bell className="size-4 text-muted-foreground" />
            {t("Notifications")}
          </h2>
          <div className="min-w-0">
            <PushNotificationsSetting userId={user?.id ?? ""} />
          </div>
        </section>

        <section
          aria-labelledby="settings-public-page"
          className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10"
        >
          <h2
            id="settings-public-page"
            className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-tight"
          >
            <QrCode className="size-4 text-muted-foreground" />
            Public page
          </h2>
          <div className="min-w-0 space-y-2">
            <PublicPageStatusControl userId={profile.id} />
            <QrButtonVisibility
              profileId={profile.id}
              initial={profile.show_qr_button !== false}
              onSaved={() => void refetch()}
            />
            <WatermarkToggle />
            {isProfileVerified(profile) ? (
              <VerifiedBadgeColorPicker profileId={profile.id} />
            ) : null}
            {SECTIONS.map((s) => (
              <Button
                key={s.to}
                asChild
                variant="ghost"
                className="dash-card-inner dash-layer-3 h-auto w-full justify-start gap-3 whitespace-normal px-4 py-3 text-start text-foreground hover:bg-[var(--dash-layer-3-hover)] hover:text-foreground"
              >
                <Link to={s.to}>
                  <s.icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{s.label}</span>
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">
                      {s.desc}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                </Link>
              </Button>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="settings-security"
          className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10"
        >
          <h2
            id="settings-security"
            className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-tight"
          >
            <ShieldCheck className="size-4 text-muted-foreground" />
            Account &amp; Security
          </h2>
          <div className="min-w-0 space-y-2">
            <Button
              asChild
              variant="ghost"
              className="dash-card-inner dash-layer-3 h-auto w-full justify-start gap-3 whitespace-normal px-4 py-3 text-start text-foreground hover:bg-[var(--dash-layer-3-hover)] hover:text-foreground"
            >
              <Link to="/dashboard/informations">
                <UserRound className="text-muted-foreground" />
                <span className="min-w-0 flex-1">Edit My Information</span>
                <ChevronRight className="text-muted-foreground rtl:rotate-180" />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="dash-card-inner dash-layer-3 h-auto w-full justify-start gap-3 whitespace-normal px-4 py-3 text-start text-foreground hover:bg-[var(--dash-layer-3-hover)] hover:text-foreground"
            >
              <Link to="/dashboard/informations" search={{ tab: "security" }}>
                <ShieldCheck className="text-muted-foreground" />
                <span className="min-w-0 flex-1">Account &amp; Security</span>
                <ChevronRight className="text-muted-foreground rtl:rotate-180" />
              </Link>
            </Button>
          </div>
        </section>

        <section
          aria-labelledby="settings-deletion"
          className="dash-card grid min-w-0 gap-5 p-5 sm:grid-cols-[170px_minmax(0,1fr)] sm:p-6 lg:gap-10"
        >
          <h2
            id="settings-deletion"
            className="flex items-center gap-2 self-start font-display text-base font-semibold tracking-normal"
          >
            <Trash2 className="size-4 text-destructive" />
            Account &amp; Deletion
          </h2>
          <div className="min-w-0">
            <Button
              asChild
              variant="tonalDestructive"
              className="h-auto min-h-10 max-w-full whitespace-normal py-2"
            >
              <Link to="/dashboard/account">
                <Trash2 />
                Account &amp; Deletion
                <ChevronRight className="rtl:rotate-180" />
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </TooltipProvider>
  );
}
