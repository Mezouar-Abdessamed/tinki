import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUp,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  Film,
  GripVertical,
  Image as ImageIcon,
  Languages,
  Mail,
  Menu,
  Phone,
  QrCode as QrCodeIcon,
  ShieldCheck,
  Sparkles,
  Type,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import demoProfileAvatar from "@/assets/demo-profile-avatar.jpg";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ExpandingButton } from "@/components/ExpandingButton";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import {
  AnalyticsMock,
  BrowserFrame,
  DemoPublicProfile,
  DemoQr,
  PhoneFrame,
  QrDownloadRow,
  ShareStrip,
  brandQr,
} from "@/components/landing/LandingShowcaseMockups";
import { ScrollReveal } from "@/components/landing/ScrollReveal";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { SocialIcon } from "@/components/SocialIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TinkiBrand, TinkiInlineText } from "@/components/TinkiBrand";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { SUPPORTED_LANGUAGES, useLanguage } from "@/lib/i18n";
import {
  BACKGROUND_MODES,
  DEMO_LINK_ROWS,
  FONT_SHOWCASE,
  HERO_SPECS,
  LANDING_DOT_SHAPES,
  LANDING_EYE_SHAPES,
  LANDING_FAQ,
  LANDING_NAV,
  LANDING_QR_PRESETS,
  LANDING_THEME_PRESETS,
  WORKFLOW_STEPS,
} from "@/lib/landing-content";
import { textTypographyStyle, type FontFamilyKey } from "@/lib/profiles";
import { ensureProfileFontsLoaded } from "@/lib/font-loading";
import { SOCIAL_PLATFORMS } from "@/lib/social-platforms";
import type { QrSettings } from "@/lib/qr-settings";
import { registrationEntryPath } from "@/lib/signup-config";
import { resolveActiveSectionId } from "@/lib/sliding-indicator";

const TITLE = "Tinki — One link for everywhere you show up";
const DESCRIPTION =
  "Bring 16 social networks, custom links, a custom QR code, and real visitor stats together on one page built around your style.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function SectionHead({
  title,
  body,
  center = false,
}: {
  title: string;
  body?: string;
  center?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <ScrollReveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <h2 className="font-display text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl">
        <TinkiInlineText text={t(title)} />
      </h2>
      {body ? (
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          <TinkiInlineText text={t(body)} />
        </p>
      ) : null}
    </ScrollReveal>
  );
}

function Landing() {
  const { lang, setLang, t } = useLanguage();
  const { session } = useAuth();
  const signedIn = Boolean(session);
  const currentLanguage =
    SUPPORTED_LANGUAGES.find((item) => item.code === lang) ?? SUPPORTED_LANGUAGES[0]!;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const [activeNavHref, setActiveNavHref] = useState<string | null>(null);
  const [hoveredNavHref, setHoveredNavHref] = useState<string | null>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const themeTabsRef = useRef<HTMLDivElement>(null);
  const fontWeightTabsRef = useRef<HTMLDivElement>(null);
  const dotShapesTabsRef = useRef<HTMLDivElement>(null);
  const eyeShapesTabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ensureProfileFontsLoaded();
    const updateScroll = () => {
      setNavScrolled(window.scrollY > 16);
      const sectionBounds = LANDING_NAV.map((item) => {
        const id = item.href.replace(/^#/, "");
        const el = document.getElementById(id);
        if (!el) return null;
        return {
          id: item.href,
          top: el.getBoundingClientRect().top + window.scrollY,
          height: el.offsetHeight,
        };
      }).filter((bound): bound is { id: string; top: number; height: number } => bound !== null);

      setActiveNavHref(resolveActiveSectionId(sectionBounds, window.scrollY, window.innerHeight));
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, []);

  const defaultLightTheme = LANDING_THEME_PRESETS[1] ?? LANDING_THEME_PRESETS[0]!;
  const [activeThemeId, setActiveThemeId] = useState<string>(defaultLightTheme.id);
  const [previewCover, setPreviewCover] = useState(true);
  const [previewQrButton, setPreviewQrButton] = useState(true);
  const [selectedPlatformKey, setSelectedPlatformKey] = useState<string>(SOCIAL_PLATFORMS[0]!.key);
  const [activeFontFamily, setActiveFontFamily] = useState<FontFamilyKey>(FONT_SHOWCASE[0]!.family);
  const [activeFontWeight, setActiveFontWeight] = useState<400 | 600 | 700>(600);
  const [activeFontItalic, setActiveFontItalic] = useState(false);
  const [qrSettings, setQrSettings] = useState<QrSettings>(() => ({
    ...brandQr,
    ...LANDING_QR_PRESETS[1]!.patch,
  }));

  const activeTheme =
    LANDING_THEME_PRESETS.find((item) => item.id === activeThemeId) ?? defaultLightTheme;
  const selectedPlatform =
    SOCIAL_PLATFORMS.find((item) => item.key === selectedPlatformKey) ?? SOCIAL_PLATFORMS[0]!;
  const activeFont =
    FONT_SHOWCASE.find((item) => item.family === activeFontFamily) ?? FONT_SHOWCASE[0]!;
  const matchedQrPresetId =
    LANDING_QR_PRESETS.find(
      (preset) =>
        preset.patch.foregroundColor === qrSettings.foregroundColor &&
        preset.patch.backgroundColor === qrSettings.backgroundColor &&
        preset.patch.moduleShape === qrSettings.moduleShape &&
        preset.patch.eyeShape === qrSettings.eyeShape,
    )?.id ?? null;

  function navigateFromSidebar(href: string) {
    setMobileMenuOpen(false);
    const id = href.replace(/^#/, "");
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }, 320);
  }

  const primaryCta = signedIn ? (
    <Link to="/dashboard">
      {t("Open your dashboard")}{" "}
      <ArrowRight className="ms-2 inline h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
    </Link>
  ) : (
    <Link to={registrationEntryPath()}>
      {t("Create account")}{" "}
      <ArrowRight className="ms-2 inline h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
    </Link>
  );

  const authActions = (btnClass = "") =>
    signedIn ? (
      <Button asChild size="sm" className={btnClass}>
        <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)}>
          {t("Dashboard")}
        </Link>
      </Button>
    ) : (
      <Button asChild size="sm" className={btnClass}>
        <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
          {t("Log in")}
        </Link>
      </Button>
    );

  const renderLanguageMenu = (align: "center" | "end" = "end") => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("Language")}
          className="h-9 gap-2 rounded-lg px-3 text-xs font-medium whitespace-nowrap text-foreground/75 hover:bg-white/65 hover:text-foreground dark:text-slate-100/85 dark:hover:bg-[var(--landing-layer-3)] dark:hover:text-white"
        >
          <Languages className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="hidden sm:inline" lang={lang}>
            {currentLanguage.label}
          </span>
          <span className="uppercase sm:hidden">{lang}</span>
          <ChevronDown className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-40">
        {SUPPORTED_LANGUAGES.map((option) => (
          <DropdownMenuItem
            key={option.code}
            onSelect={() => setLang(option.code)}
            className="flex cursor-pointer items-center justify-between gap-3"
          >
            <span lang={option.code}>{option.label}</span>
            {lang === option.code ? (
              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const faqMidpoint = Math.ceil(LANDING_FAQ.length / 2);
  const faqColumns = [LANDING_FAQ.slice(0, faqMidpoint), LANDING_FAQ.slice(faqMidpoint)];

  return (
    <div className="landing-shell relative min-h-dvh overflow-x-clip text-foreground">
      <SmoothScroll />

      {/* Top Navigation */}
      <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4 lg:px-10 xl:px-16">
        <div
          dir="ltr"
          data-scrolled={navScrolled ? "true" : "false"}
          className="nav-telegram-glass landing-enter-down pointer-events-auto relative mx-auto grid h-14 w-full max-w-[1360px] grid-cols-[auto_1fr_auto] items-center gap-2 rounded-[20px] px-2 sm:h-16 sm:gap-3 sm:rounded-[24px] sm:px-3 lg:flex lg:justify-between lg:px-4"
        >
          <div className="justify-self-start">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <TinkiBrand size="md" />
            </Link>
          </div>

          <nav
            ref={desktopNavRef}
            dir={lang === "ar" ? "rtl" : "ltr"}
            aria-label={t("Main")}
            onMouseLeave={() => setHoveredNavHref(null)}
            className="relative hidden items-center gap-1 lg:flex"
          >
            <SlidingIndicator
              containerRef={desktopNavRef}
              activeKey={hoveredNavHref ?? activeNavHref}
              variant="navbar"
            />
            {LANDING_NAV.map((n, index) => {
              const isSelected = (hoveredNavHref ?? activeNavHref) === n.href;
              return (
                <a
                  key={n.href}
                  href={n.href}
                  data-indicator-id={n.href}
                  data-tactile-press="true"
                  aria-current={activeNavHref === n.href ? "location" : undefined}
                  onMouseEnter={() => setHoveredNavHref(n.href)}
                  onFocus={() => setHoveredNavHref(n.href)}
                  onBlur={() => setHoveredNavHref(null)}
                  style={{
                    ["--enter-y" as string]: "-6px",
                    ["--enter-dur" as string]: "450ms",
                    ["--enter-delay" as string]: `${100 + index * 45}ms`,
                  }}
                  className={`landing-enter-down relative z-10 shrink-0 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                    isSelected
                      ? "text-foreground dark:text-white"
                      : "text-foreground/75 hover:text-foreground dark:text-slate-100/82 dark:hover:text-white"
                  }`}
                >
                  {t(n.label)}
                </a>
              );
            })}
          </nav>

          <div className="justify-self-center lg:hidden">{renderLanguageMenu("center")}</div>

          <div className="flex shrink-0 items-center gap-2 justify-self-end sm:gap-2">
            <div className="hidden lg:block">{renderLanguageMenu("end")}</div>
            <ThemeToggle className="h-10 w-10 rounded-lg bg-white/55 text-foreground hover:bg-white/80 dark:bg-[var(--landing-layer-3)] dark:text-slate-100 dark:hover:bg-[var(--landing-layer-3-hover)] lg:h-9 lg:w-9" />
            <div className="hidden sm:block">
              {authActions("rounded-lg px-4 whitespace-nowrap")}
            </div>
            <div className="lg:hidden">
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("Open menu")}
                    className="h-10 w-10 rounded-lg bg-white/55 text-foreground hover:bg-white/80 dark:bg-[var(--landing-layer-3)] dark:text-slate-100 dark:hover:bg-[var(--landing-layer-3-hover)] sm:h-11 sm:w-11"
                  >
                    <Menu className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  className="flex w-72 flex-col justify-between p-6"
                >
                  <SheetTitle className="sr-only">{t("Main")}</SheetTitle>
                  <div className="flex justify-center" onClick={() => setMobileMenuOpen(false)}>
                    <Link to="/" className="inline-flex min-h-11 items-center">
                      <TinkiBrand size="md" />
                    </Link>
                  </div>
                  <nav
                    ref={mobileNavRef}
                    aria-label={t("Main")}
                    className="relative flex flex-1 flex-col items-center justify-center gap-2"
                  >
                    <SlidingIndicator
                      containerRef={mobileNavRef}
                      activeKey={activeNavHref}
                      variant="pill"
                      showAccentBar
                    />
                    {LANDING_NAV.map((n) => {
                      const active = activeNavHref === n.href;
                      return (
                        <a
                          key={n.href}
                          href={n.href}
                          data-indicator-id={n.href}
                          data-tactile-press="true"
                          aria-current={active ? "location" : undefined}
                          onClick={(event) => {
                            event.preventDefault();
                            navigateFromSidebar(n.href);
                          }}
                          className={`relative z-10 flex min-h-11 w-full items-center justify-center rounded-lg px-4 py-3 text-center text-base font-medium transition-colors ${
                            active
                              ? "text-foreground"
                              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                          }`}
                        >
                          {t(n.label)}
                        </a>
                      );
                    })}
                  </nav>
                  <div className="space-y-2 rounded-xl bg-[color-mix(in_oklab,var(--landing-layer-1)_50%,var(--landing-layer-3))] p-3">
                    <ThemeToggle showLabel />
                    {authActions("w-full justify-center")}
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Split + Full-Width Proof Specs */}
        <section className="w-full px-5 pt-8 pb-10 sm:px-8 lg:px-14 lg:pt-12 lg:pb-12 xl:px-20">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col items-center text-center lg:col-span-7 lg:items-start lg:text-start">
              <h1
                style={{
                  ["--enter-y" as string]: "20px",
                  ["--enter-dur" as string]: "650ms",
                  ["--enter-delay" as string]: "80ms",
                }}
                className="landing-enter-up max-w-3xl font-display text-[clamp(2.45rem,4.7vw,4.35rem)] leading-[1.03] font-bold tracking-tight text-balance text-foreground rtl:leading-[1.38] rtl:tracking-normal"
              >
                {t("One link for everything you share.")}
                <br />
                <span className="text-primary">{t("Designed to look like you")}</span>
              </h1>

              <p
                style={{
                  ["--enter-y" as string]: "16px",
                  ["--enter-dur" as string]: "600ms",
                  ["--enter-delay" as string]: "180ms",
                }}
                className="landing-enter-up mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
              >
                {t(
                  "Put your 16 social accounts, direct contact links, and custom QR code on a single page — with real stats showing what clicks and where visitors come from.",
                )}
              </p>

              <div
                style={{
                  ["--enter-y" as string]: "16px",
                  ["--enter-dur" as string]: "600ms",
                  ["--enter-delay" as string]: "280ms",
                }}
                className="landing-enter-up mt-8 flex w-full flex-col items-center gap-4 sm:w-auto sm:flex-row sm:flex-wrap lg:items-center"
              >
                <Button
                  asChild
                  size="lg"
                  className="group h-12 w-full rounded-lg px-7 whitespace-nowrap sm:w-auto"
                >
                  {primaryCta}
                </Button>
                {!signedIn && (
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="landing-layer-3 h-12 w-full rounded-lg bg-[var(--landing-layer-3)] px-6 whitespace-nowrap sm:w-auto dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
                  >
                    <Link to="/login">{t("Log in")}</Link>
                  </Button>
                )}
                <Button
                  asChild
                  variant="ghost"
                  size="lg"
                  className="h-12 w-full rounded-lg px-6 whitespace-nowrap sm:w-auto"
                >
                  <a href="#features">{t("See what it does")}</a>
                </Button>
              </div>

              <div
                style={{
                  ["--enter-y" as string]: "12px",
                  ["--enter-dur" as string]: "550ms",
                  ["--enter-delay" as string]: "360ms",
                }}
                className="landing-enter-up mt-9 flex flex-wrap items-center justify-center gap-4 text-muted-foreground lg:justify-start"
                aria-label={t("Supported platforms include")}
              >
                {(
                  [
                    "instagram",
                    "tiktok",
                    "facebook",
                    "snapchat",
                    "linkedin",
                    "x",
                    "youtube",
                    "whatsapp",
                    "github",
                    "discord",
                  ] as const
                ).map((k) => (
                  <SocialIcon
                    key={k}
                    platform={k}
                    className="h-4 w-4 transition-transform duration-150 hover:scale-110 hover:text-primary"
                  />
                ))}
                <span className="text-xs font-medium text-muted-foreground">
                  {t("all 16 platforms supported")}
                </span>
              </div>
            </div>

            <div
              style={{
                ["--enter-y" as string]: "32px",
                ["--enter-dur" as string]: "700ms",
                ["--enter-delay" as string]: "200ms",
              }}
              className="landing-enter-up relative mx-auto w-full max-w-[330px] sm:max-w-[350px] lg:col-span-5"
            >
              <PhoneFrame>
                <DemoPublicProfile compact showCover showQrButton theme={defaultLightTheme} />
              </PhoneFrame>
              <div
                style={{
                  ["--enter-y" as string]: "16px",
                  ["--enter-dur" as string]: "600ms",
                  ["--enter-delay" as string]: "400ms",
                }}
                className="landing-enter-up tactile-card landing-layer-3 absolute bottom-3 -start-4 z-20 hidden items-center gap-3 rounded-[20px] p-3 text-start sm:flex sm:-start-10 lg:-start-28 xl:-start-32"
              >
                <DemoQr size={64} />
                <div className="pe-2">
                  <p className="text-sm font-medium text-foreground">{t("Scan to open")}</p>
                  <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                    /abdessamed
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Architectural Specs Strip */}
          <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:mt-12">
            {HERO_SPECS.map((spec) => (
              <div
                key={spec.label}
                className="landing-layer-2 rounded-xl px-4 py-4 sm:px-5 sm:py-5"
              >
                <dt className="text-xs text-muted-foreground">{t(spec.label)}</dt>
                <dd
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl"
                  dir="ltr"
                >
                  <AnimatedNumber value={spec.value} duration={780} />
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Live Interactive Showcase (BrowserFrame + DemoPublicProfile) */}
        <section className="landing-band-alt">
          <div className="w-full px-5 py-12 sm:px-8 lg:px-14 lg:py-16 xl:px-20">
            <SectionHead
              center
              title="See your page adapt in real time"
              body="Switch between themes below to watch the background, card surface, typography, and icons update together — no guesswork before you publish."
            />

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <div
                ref={themeTabsRef}
                role="group"
                aria-label={t("Theme presets")}
                className="landing-layer-2 relative inline-flex flex-wrap items-center justify-center gap-1 rounded-xl p-1"
              >
                <SlidingIndicator
                  containerRef={themeTabsRef}
                  activeKey={activeTheme.id}
                  variant="pill"
                  className="rounded-lg"
                />
                {LANDING_THEME_PRESETS.map((preset) => {
                  const active = preset.id === activeTheme.id;
                  return (
                    <Button
                      key={preset.id}
                      type="button"
                      size="sm"
                      variant="ghost"
                      data-indicator-id={preset.id}
                      onClick={() => setActiveThemeId(preset.id)}
                      aria-pressed={active}
                      className={`relative z-10 min-h-9 rounded-lg px-4 text-xs hover:bg-transparent ${
                        active ? "text-primary font-semibold" : "text-muted-foreground"
                      }`}
                    >
                      <TinkiInlineText text={t(preset.label)} />
                    </Button>
                  );
                })}
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPreviewCover((current) => !current)}
                aria-pressed={previewCover}
                className="landing-layer-3 min-h-10 gap-2 rounded-lg bg-[var(--landing-layer-3)] px-4 text-xs dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>{t("Cover banner")}:</span>
                <span
                  className={
                    previewCover
                      ? "font-semibold text-primary"
                      : "font-medium text-muted-foreground"
                  }
                >
                  {t(previewCover ? "Visible" : "Hidden")}
                </span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPreviewQrButton((current) => !current)}
                aria-pressed={previewQrButton}
                className="landing-layer-3 min-h-10 gap-2 rounded-lg bg-[var(--landing-layer-3)] px-4 text-xs dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
              >
                <QrCodeIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>{t("Public QR button")}:</span>
                <span
                  className={
                    previewQrButton
                      ? "font-semibold text-primary"
                      : "font-medium text-muted-foreground"
                  }
                >
                  {t(previewQrButton ? "Visible" : "Hidden")}
                </span>
              </Button>
            </div>

            <ScrollReveal className="relative mt-8">
              <BrowserFrame url="tinki.app/abdessamed" className="mx-auto w-full max-w-6xl">
                <DemoPublicProfile
                  theme={activeTheme}
                  showCover={previewCover}
                  showQrButton={previewQrButton}
                />
              </BrowserFrame>
            </ScrollReveal>
          </div>
        </section>

        {/* Capabilities Bento */}
        <section id="features" className="scroll-mt-20">
          <div className="w-full px-5 py-12 sm:px-8 lg:px-14 lg:py-16 xl:px-20">
            <SectionHead
              title="Every detail visitors notice, built in"
              body="From link order and cover framing to readable QR codes and country insights, every piece works in harmony so your page feels finished."
            />

            <div className="mt-8 grid gap-4 lg:mt-10 lg:grid-cols-12">
              {/* Socials + Custom Links */}
              <ScrollReveal className="landing-card flex min-w-0 flex-col justify-between p-5 transition-colors sm:p-7 lg:col-span-7">
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
                    {t("One home for every link")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t("Connect 16 social platforms alongside websites, email, and phone.")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Drag to prioritize what visitors see first, choose from 19 clean icons, and pause any link without losing what you saved.",
                    )}
                  </p>
                </div>

                <div className="mt-6 min-w-0 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {SOCIAL_PLATFORMS.map((platform) => {
                      const active = platform.key === selectedPlatform.key;
                      return (
                        <Button
                          key={platform.key}
                          type="button"
                          size="icon"
                          variant={active ? "tonal" : "outline"}
                          onClick={() => setSelectedPlatformKey(platform.key)}
                          onMouseEnter={() => setSelectedPlatformKey(platform.key)}
                          aria-pressed={active}
                          aria-label={platform.label}
                          title={platform.label}
                          className={
                            active
                              ? "rounded-sm font-medium"
                              : "landing-card-inner bg-[var(--landing-layer-3)] text-muted-foreground hover:text-primary dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
                          }
                        >
                          <SocialIcon platform={platform.key} className="h-4 w-4" />
                        </Button>
                      );
                    })}
                  </div>

                  <div className="landing-card-inner flex min-w-0 items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div className="flex shrink-0 items-center gap-2">
                      <SocialIcon
                        platform={selectedPlatform.key}
                        className="h-4 w-4 shrink-0 text-primary"
                      />
                      <span className="font-semibold text-foreground">
                        {selectedPlatform.label}
                      </span>
                    </div>
                    <span className="min-w-0 truncate font-mono text-muted-foreground" dir="ltr">
                      {selectedPlatform.placeholder}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {DEMO_LINK_ROWS.map((row) => {
                      const RowIcon =
                        row.linkType === "email"
                          ? Mail
                          : row.linkType === "phone"
                            ? Phone
                            : BriefcaseBusiness;
                      return (
                        <div
                          key={row.title}
                          className="landing-card-inner flex items-center gap-3 px-4 py-3"
                        >
                          <GripVertical
                            className="h-4 w-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-[color-mix(in_oklab,var(--landing-layer-1)_52%,var(--landing-layer-2))] text-foreground/80">
                            <RowIcon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">
                              {t(row.title)}
                            </p>
                            <p
                              className="truncate font-mono text-xs text-muted-foreground"
                              dir="ltr"
                            >
                              {row.detail}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-medium text-muted-foreground">
                            {t("Active")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </ScrollReveal>

              {/* Cover Banner Focal Crop + Public QR Button */}
              <ScrollReveal
                delay={60}
                className="landing-card flex min-w-0 flex-col justify-between p-5 transition-colors sm:p-7 lg:col-span-5"
              >
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
                    {t("Make a strong first impression")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t("Your header sets the tone before anyone scrolls.")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Frame your cover banner and avatar exactly where you want them, and keep a quick-share QR button within reach on every visit.",
                    )}
                  </p>
                </div>

                <div className="tactile-card landing-card-inner mt-6 overflow-hidden">
                  <div className="relative aspect-[851/315] overflow-hidden">
                    <img
                      src="/presets/geometric.svg"
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 ease-out hover:scale-105"
                    />
                    <span className="landing-layer-3 absolute start-3 top-3 grid h-8 w-8 place-items-center rounded-sm text-foreground shadow-xs backdrop-blur-md">
                      <QrCodeIcon className="h-4 w-4 text-foreground/85" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="-mt-7 flex flex-wrap items-end justify-between gap-2 px-4 pb-3">
                    <img
                      src={demoProfileAvatar}
                      alt=""
                      className="relative z-10 h-14 w-14 rounded-full object-cover shadow-xs ring-2 ring-[var(--landing-layer-3)]"
                    />
                    <span
                      className="font-mono text-xs text-muted-foreground tabular-nums"
                      dir="ltr"
                    >
                      {t("Focal crop")} · 50% / 48%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[color-mix(in_oklab,var(--landing-layer-1)_42%,var(--landing-layer-2))] px-4 py-3 text-xs text-muted-foreground">
                    <span>{t("Public QR button")}</span>
                    <span className="font-medium text-primary">{t("Visible")}</span>
                  </div>
                </div>
              </ScrollReveal>

              {/* Five Languages & Arabic RTL */}
              <ScrollReveal
                delay={90}
                className="landing-card flex min-w-0 flex-col justify-between p-5 transition-colors sm:p-6 lg:col-span-4"
              >
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {t("Built for a global audience")}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-foreground/85">
                    {t("Five languages, native right-to-left.")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Switch seamlessly between English, Français, Español, Deutsch, and العربية — with full Arabic layout mirroring built right into every screen.",
                    )}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {SUPPORTED_LANGUAGES.map((item) => (
                    <Button
                      key={item.code}
                      type="button"
                      size="sm"
                      variant={lang === item.code ? "tonal" : "outline"}
                      onClick={() => setLang(item.code)}
                      aria-pressed={lang === item.code}
                      className={`min-h-10 rounded-sm px-3 text-xs ${
                        lang === item.code
                          ? "font-medium"
                          : "landing-layer-3 bg-[var(--landing-layer-3)] dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
                      }`}
                    >
                      <span lang={item.code}>{item.label}</span>
                    </Button>
                  ))}
                </div>
              </ScrollReveal>

              {/* Safety Checks */}
              <ScrollReveal
                delay={120}
                className="landing-card flex min-w-0 flex-col justify-between p-5 transition-colors sm:p-6 lg:col-span-4"
              >
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {t("Confidence before you share")}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-foreground/85">
                    {t("Readable text and verified QR scans.")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Tinki flags low contrast or hard-to-scan QR colors before you publish and fixes legibility with one click.",
                    )}
                  </p>
                </div>
                <div className="landing-card-inner mt-5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-primary">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("Readable — scanned and verified")}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-verified">{t("1-click fix")}</span>
                </div>
              </ScrollReveal>

              {/* Auth & Account Control */}
              <ScrollReveal
                delay={150}
                className="landing-card flex min-w-0 flex-col justify-between p-5 transition-colors sm:p-6 lg:col-span-4"
              >
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {t("Your page, on your terms")}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-foreground/85">
                    {t("Simple sign-in, full ownership.")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Sign in with Google or email, never lose edits by accident, reset passwords securely, or remove your account permanently anytime.",
                    )}
                  </p>
                </div>
                <div className="landing-card-inner mt-5 flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{t("My Information & Security")}</span>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Customization, Video Backgrounds & Interactive Typography Studio */}
        <section id="customization" className="landing-band-alt scroll-mt-20">
          <div className="grid w-full items-center gap-10 px-5 py-12 sm:px-8 lg:grid-cols-2 lg:px-14 lg:py-16 xl:px-20">
            <div className="min-w-0">
              <SectionHead
                title="Give your page a voice of its own"
                body="Start with a curated theme or shape every surface yourself — gradients, patterns, looping video, typefaces, and icon palettes."
              />

              <div className="mt-8 space-y-2">
                {BACKGROUND_MODES.map((mode) => {
                  const ModeIcon =
                    mode.key === "video" ? Film : mode.key === "pattern" ? ImageIcon : Sparkles;
                  return (
                    <div
                      key={mode.key}
                      className="flex items-start gap-4 rounded-xl bg-[color-mix(in_oklab,var(--landing-layer-1)_38%,var(--landing-layer-2))] px-4 py-4 transition-colors hover:bg-[var(--landing-layer-2)]"
                    >
                      <ModeIcon
                        className="mt-1 h-4 w-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="font-display text-sm font-semibold text-foreground">
                          {t(mode.label)}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {t(mode.summary)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="landing-card mt-8 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Type className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    <span>{t("Typography for name & bio")}</span>
                  </div>
                  <span
                    className="text-sm font-medium text-foreground"
                    style={textTypographyStyle({
                      family: activeFont.family,
                      weight: activeFontWeight,
                      italic: activeFontItalic,
                    })}
                  >
                    {activeFont.label}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {t(
                    "Choose from 5 curated typefaces with custom weights, italic styles, colors and live contrast checking",
                  )}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <div
                    ref={fontWeightTabsRef}
                    role="group"
                    aria-label={t("Font weight")}
                    className="relative inline-flex items-center gap-1 rounded-lg bg-[color-mix(in_oklab,var(--landing-layer-1)_68%,var(--landing-layer-2))] p-1"
                  >
                    <SlidingIndicator
                      containerRef={fontWeightTabsRef}
                      activeKey={activeFontWeight}
                      variant="layer3"
                      className="rounded-sm"
                    />
                    {(
                      [
                        { weight: 400, label: "Normal" },
                        { weight: 600, label: "Semibold" },
                        { weight: 700, label: "Bold" },
                      ] as const
                    ).map((w) => {
                      const active = activeFontWeight === w.weight;
                      return (
                        <Button
                          key={w.weight}
                          type="button"
                          size="sm"
                          variant="ghost"
                          data-indicator-id={w.weight}
                          onClick={() => setActiveFontWeight(w.weight)}
                          aria-pressed={active}
                          className={`relative z-10 h-8 rounded-sm px-3 text-xs hover:bg-transparent ${
                            active ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {t(w.label)}
                        </Button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={activeFontItalic ? "tonal" : "outline"}
                    onClick={() => setActiveFontItalic((prev) => !prev)}
                    aria-pressed={activeFontItalic}
                    className={`h-9 rounded-sm px-3 text-xs italic ${
                      activeFontItalic
                        ? "font-medium"
                        : "landing-layer-3 bg-[var(--landing-layer-3)] dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
                    }`}
                  >
                    {t("Italic")}
                  </Button>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {FONT_SHOWCASE.map((font) => {
                    const selected = font.family === activeFont.family;
                    return (
                      <button
                        key={font.family}
                        type="button"
                        onClick={() => setActiveFontFamily(font.family)}
                        aria-pressed={selected}
                        className={`landing-card-inner min-h-11 cursor-pointer px-3 py-2 text-start transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] ${
                          selected
                            ? "bg-primary/14 text-foreground dark:bg-primary/18"
                            : "hover:bg-[var(--landing-layer-3-hover)]"
                        }`}
                      >
                        <p
                          className="text-sm text-foreground"
                          style={textTypographyStyle({
                            family: font.family,
                            weight: selected ? activeFontWeight : 600,
                            italic: selected ? activeFontItalic : false,
                          })}
                        >
                          {font.label}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{t(font.sample)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <ScrollReveal
              delay={100}
              className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-4"
            >
              {[
                {
                  bg: "linear-gradient(160deg, oklch(0.55 0.12 196), oklch(0.24 0.04 250))",
                  label: "Gradient",
                  isVideo: false,
                },
                {
                  bg: "url('/presets/geometric.svg') center / cover no-repeat, oklch(0.22 0.02 250)",
                  label: "Photo preset",
                  isVideo: false,
                },
                {
                  bg: "radial-gradient(circle at top, oklch(0.68 0.14 70), oklch(0.25 0.04 250))",
                  label: "Looping video",
                  isVideo: true,
                },
              ].map((card, i) => (
                <figure
                  key={card.label}
                  className={`mx-auto w-full max-w-[220px] sm:max-w-none ${i === 1 ? "sm:translate-y-6" : ""}`}
                >
                  <div
                    className="tactile-card relative aspect-[9/16] rounded-3xl p-3 shadow-sm sm:p-3"
                    style={{ background: card.bg }}
                  >
                    {card.isVideo && (
                      <span className="absolute end-4 top-4 text-white/90" aria-hidden="true">
                        <Film className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div className="landing-layer-2 flex h-full flex-col items-center rounded-lg p-3 pt-4 sm:p-3 sm:pt-5">
                      <span className="h-9 w-9 shrink-0 rounded-full bg-secondary shadow-xs sm:h-10 sm:w-10" />
                      <span className="mt-3 h-2 w-3/4 max-w-16 rounded-full bg-foreground/75" />
                      <span className="mt-2 h-1 w-4/5 max-w-20 rounded-full bg-muted-foreground/35" />
                      <div className="mt-4 flex gap-2">
                        {[0, 1, 2].map((d) => (
                          <span
                            key={d}
                            className={`h-4 w-4 rounded-full sm:h-5 sm:w-5 ${
                              d === 0 ? "bg-primary/80" : "bg-foreground/15"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="mt-4 h-4 w-full rounded-sm bg-secondary sm:h-5" />
                      <span className="mt-2 h-4 w-full rounded-sm bg-secondary sm:h-5" />
                    </div>
                  </div>
                  <figcaption className="mt-3 text-center text-xs font-medium text-muted-foreground">
                    {t(card.label)}
                  </figcaption>
                </figure>
              ))}
            </ScrollReveal>
          </div>
        </section>

        {/* Interactive Branded QR Studio */}
        <section id="qr-studio" className="scroll-mt-20">
          <div className="grid w-full items-center gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-14 lg:py-16 xl:px-20">
            <ScrollReveal className="flex min-w-0 flex-col items-center">
              <div className="landing-card tactile-card flex w-full max-w-xs flex-col items-center gap-4 p-5 sm:p-6">
                <DemoQr size={196} settings={qrSettings} />
                <div className="flex items-center gap-2 text-xs font-medium text-primary">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("Readable — scanned and verified")}</span>
                </div>
                <QrDownloadRow settings={qrSettings} />
              </div>
            </ScrollReveal>

            <div className="min-w-0">
              <SectionHead
                title="A QR code people actually scan"
                body="Customize colors, dot geometry, and corner shapes — the center emblem adapts automatically while keeping every scan fast and reliable."
              />

              <div className="landing-card mt-8 space-y-5 p-5 sm:p-6">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("Quick styles")}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {LANDING_QR_PRESETS.map((preset) => {
                      const active = matchedQrPresetId === preset.id;
                      return (
                        <Button
                          key={preset.id}
                          type="button"
                          size="sm"
                          variant={active ? "tonal" : "outline"}
                          onClick={() => {
                            setQrSettings((curr) => ({ ...curr, ...preset.patch }));
                          }}
                          aria-pressed={active}
                          className={`gap-2 rounded-sm px-3 text-xs ${
                            active
                              ? "font-medium"
                              : "landing-layer-3 bg-[var(--landing-layer-3)] dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
                          }`}
                        >
                          <span
                            className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-xs shadow-xs ring-1 ring-foreground/15"
                            style={{ backgroundColor: preset.patch.backgroundColor }}
                            aria-hidden="true"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: preset.patch.foregroundColor }}
                            />
                          </span>
                          {t(preset.label)}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("Dot shape")}</p>
                  <div
                    ref={dotShapesTabsRef}
                    className="relative mt-3 inline-flex flex-wrap gap-1 rounded-lg bg-[color-mix(in_oklab,var(--landing-layer-1)_68%,var(--landing-layer-2))] p-1"
                  >
                    <SlidingIndicator
                      containerRef={dotShapesTabsRef}
                      activeKey={qrSettings.moduleShape}
                      variant="layer3"
                      className="rounded-sm"
                    />
                    {LANDING_DOT_SHAPES.map((shape) => {
                      const active = qrSettings.moduleShape === shape.value;
                      return (
                        <Button
                          key={shape.value}
                          type="button"
                          size="sm"
                          variant="ghost"
                          data-indicator-id={shape.value}
                          onClick={() =>
                            setQrSettings((curr) => ({ ...curr, moduleShape: shape.value }))
                          }
                          aria-pressed={active}
                          className={`relative z-10 h-8 rounded-sm px-3 text-xs hover:bg-transparent ${
                            active ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {t(shape.label)}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("Corner shape")}</p>
                  <div
                    ref={eyeShapesTabsRef}
                    className="relative mt-3 inline-flex flex-wrap gap-1 rounded-lg bg-[color-mix(in_oklab,var(--landing-layer-1)_68%,var(--landing-layer-2))] p-1"
                  >
                    <SlidingIndicator
                      containerRef={eyeShapesTabsRef}
                      activeKey={qrSettings.eyeShape}
                      variant="layer3"
                      className="rounded-sm"
                    />
                    {LANDING_EYE_SHAPES.map((eye) => {
                      const active = qrSettings.eyeShape === eye.value;
                      return (
                        <Button
                          key={eye.value}
                          type="button"
                          size="sm"
                          variant="ghost"
                          data-indicator-id={eye.value}
                          onClick={() =>
                            setQrSettings((curr) => ({ ...curr, eyeShape: eye.value }))
                          }
                          aria-pressed={active}
                          className={`relative z-10 h-8 rounded-sm px-3 text-xs hover:bg-transparent ${
                            active ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {t(eye.label)}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
                {[
                  "Logo tinted dynamically to match QR color",
                  "Profile photo medallion centered at top",
                  "Real scan verification before saving",
                  "High-resolution PNG download",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-muted-foreground">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{t(item)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Analytics */}
        <section id="analytics" className="landing-band-alt scroll-mt-20">
          <div className="grid w-full items-center gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[0.78fr_1.22fr] lg:px-14 lg:py-16 xl:px-20">
            <SectionHead
              title="Know what connects with your audience"
              body="See who opened your page, which links earned clicks, and which countries tuned in — with your own visits automatically excluded."
            />
            <ScrollReveal delay={100} className="min-w-0">
              <AnalyticsMock />
              <p className="mt-3 text-xs text-muted-foreground">
                {t("Illustration with sample numbers — not real user data")}
              </p>
            </ScrollReveal>
          </div>
        </section>

        {/* Three Steps */}
        <section id="how-it-works" className="scroll-mt-20">
          <div className="w-full px-5 py-12 sm:px-8 lg:px-14 lg:py-16 xl:px-20">
            <SectionHead
              title="From blank page to live link in minutes"
              body="No clutter, no complicated builders — just three clear steps from signup to sharing."
            />

            <ol className="mt-8 grid gap-6 lg:mt-10 md:grid-cols-3">
              {WORKFLOW_STEPS.map((s, i) => (
                <ScrollReveal key={s.title} delay={i * 70}>
                  <li className="landing-card tactile-card h-full p-5 sm:p-6">
                    <h3 className="font-display text-xl font-semibold text-foreground">
                      {t(s.title)}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {t(s.body)}
                    </p>
                  </li>
                </ScrollReveal>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="faq" className="landing-band-alt scroll-mt-20">
          <div className="w-full px-5 py-12 sm:px-8 lg:px-14 lg:py-16 xl:px-20">
            <SectionHead title="Straight answers" />
            <ScrollReveal className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-2">
              {faqColumns.map((column, colIdx) => (
                <Accordion key={colIdx} type="single" collapsible className="space-y-3">
                  {column.map(([q, a]) => (
                    <AccordionItem key={q} value={q} className="landing-card px-5 sm:px-6">
                      <AccordionTrigger className="min-h-14 py-5 text-start font-display text-base font-semibold text-foreground hover:text-primary hover:no-underline">
                        <span>
                          <TinkiInlineText text={t(q)} />
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                        <TinkiInlineText text={t(a)} />
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              ))}
            </ScrollReveal>
          </div>
        </section>

        {/* Final CTA */}
        <section>
          <ScrollReveal className="w-full px-5 py-12 sm:px-8 lg:px-14 lg:py-16 xl:px-20">
            <div className="landing-layer-2 tactile-card flex flex-col items-start justify-between gap-8 rounded-[32px] p-5 sm:rounded-[40px] sm:p-7 md:flex-row md:items-center lg:p-10">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-semibold text-balance text-foreground sm:text-4xl">
                  {t("Give your audience one link worth clicking")}
                </h2>
                <p className="mt-3 text-muted-foreground">
                  {t("Build your page, style your QR code, and share everywhere you show up.")}
                </p>
                <div className="mt-6 hidden max-w-sm sm:block">
                  <ShareStrip />
                </div>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Button asChild size="lg" className="group h-12 rounded-lg px-7 whitespace-nowrap">
                  {primaryCta}
                </Button>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="landing-band-alt relative z-10">
        <div className="grid w-full gap-10 px-5 py-10 sm:grid-cols-[1.5fr_1fr_1fr] sm:px-8 lg:px-14 xl:px-20">
          <div>
            <Link to="/" className="inline-flex items-center">
              <TinkiBrand size="lg" />
            </Link>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">
              {t("One personal page for your links, your look, your QR code, and your audience.")}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">{t("Product")}</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {LANDING_NAV.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="transition-colors hover:text-foreground">
                    {t(item.label)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">{t("Account")}</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {signedIn ? (
                <li>
                  <Link to="/dashboard" className="transition-colors hover:text-foreground">
                    {t("Dashboard")}
                  </Link>
                </li>
              ) : (
                <li>
                  <Link to="/login" className="transition-colors hover:text-foreground">
                    {t("Log in")}
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[color-mix(in_oklab,var(--landing-layer-1)_50%,var(--landing-layer-2))] px-5 py-6 text-xs text-muted-foreground sm:px-8 lg:px-14 xl:px-20">
          <p>
            <TinkiInlineText
              text={`© ${new Date().getFullYear()} Tinki ${t("All rights reserved")}`}
            />
          </p>
          <ExpandingButton
            variant="outline"
            size="sm"
            alwaysExpandedOnMobile
            icon={
              <ArrowUp
                className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover/expand:text-primary"
                aria-hidden="true"
              />
            }
            label={t("Back to top")}
            aria-label={t("Back to top")}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="landing-layer-3 rounded-lg bg-[var(--landing-layer-3)] text-muted-foreground hover:text-foreground dark:bg-[var(--landing-layer-3)] dark:hover:bg-[var(--landing-layer-3-hover)]"
          />
        </div>
      </footer>
    </div>
  );
}
