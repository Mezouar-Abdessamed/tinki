import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUp,
  BarChart3,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  Film,
  GripVertical,
  Image as ImageIcon,
  Languages,
  Link2,
  Mail,
  Menu,
  Palette,
  Phone,
  QrCode as QrCodeIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Type,
  UserCircle,
  UserCog,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import demoProfileAvatar from "@/assets/demo-profile-avatar.jpg";
import { AmbientBackground } from "@/components/landing/AmbientBackground";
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
import { TinkiBrand } from "@/components/TinkiBrand";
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
  DASHBOARD_MODULES,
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
import { SOCIAL_PLATFORMS } from "@/lib/profile-validation";
import type { QrSettings } from "@/lib/qr-settings";
import { registrationEntryPath } from "@/lib/signup-config";

const TITLE = "Tinki — Your links, style, and QR code. All in one personal page";
const DESCRIPTION =
  "Collect 16 social profiles and custom links, style your card with covers and video backgrounds, share a custom QR code, and see every visit by link and country";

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

const MODULE_ICONS = {
  dashboard: BarChart3,
  profile: UserCircle,
  links: Link2,
  customize: Palette,
  qr: QrCodeIcon,
  info: ShieldCheck,
  settings: SlidersHorizontal,
  account: UserCog,
} as const;

function SectionHead({
  eyebrow,
  title,
  body,
  center = false,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  center?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <ScrollReveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="font-mono text-xs font-semibold text-primary">{t(eyebrow)}</p>
      <h2 className="mt-2.5 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {t(title)}
      </h2>
      {body ? (
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">{t(body)}</p>
      ) : null}
    </ScrollReveal>
  );
}

function Landing() {
  const { lang, setLang, t } = useLanguage();
  const { session } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const signedIn = Boolean(session);
  const currentLanguage =
    SUPPORTED_LANGUAGES.find((item) => item.code === lang) ?? SUPPORTED_LANGUAGES[0]!;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activeThemeId, setActiveThemeId] = useState<string>(LANDING_THEME_PRESETS[0]!.id);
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
    LANDING_THEME_PRESETS.find((item) => item.id === activeThemeId) ?? LANDING_THEME_PRESETS[0]!;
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
          className="h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground hover:bg-surface hover:text-foreground"
        >
          <Languages className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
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
    <div className="relative min-h-screen overflow-x-clip bg-background text-foreground">
      <SmoothScroll />
      <AmbientBackground />

      {/* 1. Three-Zone Top Bar */}
      <header className="nav-glass sticky top-0 z-40 border-b border-white/[0.12]">
        <div
          dir="ltr"
          className="landing-enter-down relative grid h-16 w-full grid-cols-3 items-center gap-3 px-5 sm:px-8 lg:flex lg:justify-between lg:px-14 xl:px-20"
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
            dir={lang === "ar" ? "rtl" : "ltr"}
            aria-label={t("Main")}
            className="hidden items-center gap-7 lg:flex"
          >
            {LANDING_NAV.map((n, index) => (
              <a
                key={n.href}
                href={n.href}
                style={{
                  ["--enter-y" as string]: "-6px",
                  ["--enter-dur" as string]: "450ms",
                  ["--enter-delay" as string]: `${100 + index * 45}ms`,
                }}
                className="landing-enter-down nav-link-glide shrink-0 py-1.5 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
              >
                {t(n.label)}
              </a>
            ))}
          </nav>

          <div className="justify-self-center lg:hidden">{renderLanguageMenu("center")}</div>

          <div className="flex shrink-0 items-center gap-2 justify-self-end">
            <div className="hidden lg:block">{renderLanguageMenu("end")}</div>
            <div className="hidden sm:block">
              {authActions("btn-nav rounded-lg px-4 whitespace-nowrap")}
            </div>
            <div className="lg:hidden">
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("Open menu")}
                    className="btn-menu h-11 w-11 rounded-lg border border-border bg-surface/60 text-muted-foreground hover:bg-surface hover:text-foreground"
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
                    aria-label={t("Main")}
                    className="flex flex-1 flex-col items-center justify-center gap-2"
                  >
                    {LANDING_NAV.map((n) => (
                      <a
                        key={n.href}
                        href={n.href}
                        onClick={(event) => {
                          event.preventDefault();
                          navigateFromSidebar(n.href);
                        }}
                        className="btn-sheet flex min-h-11 w-full items-center justify-center rounded-lg px-4 py-2.5 text-center text-base font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
                      >
                        {t(n.label)}
                      </a>
                    ))}
                  </nav>
                  <div className="border-t border-border pt-4">
                    {authActions("btn-nav w-full rounded-lg justify-center")}
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* 2. Hero Split + Full-Width Proof Specs */}
        <section className="w-full px-5 pt-8 pb-12 sm:px-8 lg:flex lg:min-h-[calc(100svh-4rem)] lg:flex-col lg:justify-between lg:px-14 lg:py-12 xl:px-20">
          <div className="my-auto grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col items-center text-center lg:col-span-7 lg:items-start lg:text-start">
              <p
                style={{
                  ["--enter-y" as string]: "10px",
                  ["--enter-dur" as string]: "500ms",
                  ["--enter-delay" as string]: "60ms",
                }}
                className="landing-enter-up font-mono text-xs font-semibold text-primary"
              >
                {t("Free personal link page")}
              </p>

              <h1
                style={{
                  ["--enter-y" as string]: "20px",
                  ["--enter-dur" as string]: "700ms",
                  ["--enter-delay" as string]: "120ms",
                }}
                className="landing-enter-up mt-3 max-w-3xl font-display text-[clamp(2.45rem,4.7vw,4.3rem)] leading-[1.03] font-bold tracking-tight text-balance"
              >
                {t("Your links, style, and QR code")}
                <br />
                <span className="text-primary">{t("All in one personal page")}</span>
              </h1>

              <p
                style={{
                  ["--enter-y" as string]: "16px",
                  ["--enter-dur" as string]: "650ms",
                  ["--enter-delay" as string]: "240ms",
                }}
                className="landing-enter-up mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
              >
                {t(
                  "Collect 16 social profiles and custom links, style your card with covers and video backgrounds, share a custom QR code, and see every visit by link and country",
                )}
              </p>

              <div
                style={{
                  ["--enter-y" as string]: "16px",
                  ["--enter-dur" as string]: "650ms",
                  ["--enter-delay" as string]: "360ms",
                }}
                className="landing-enter-up mt-8 flex w-full flex-col items-center gap-3.5 sm:w-auto sm:flex-row lg:items-center"
              >
                <Button
                  asChild
                  size="lg"
                  className="btn-hero group h-12 w-full rounded-lg bg-primary px-7 text-sm font-semibold whitespace-nowrap text-primary-foreground shadow-lg shadow-primary/15 hover:bg-primary/90 sm:w-auto"
                >
                  {primaryCta}
                </Button>
                <a
                  href="#features"
                  className="tactile-card inline-flex h-12 w-full items-center justify-center rounded-lg border border-border bg-surface px-6 text-sm font-medium whitespace-nowrap text-foreground hover:bg-secondary sm:w-auto"
                >
                  {t("Explore what's included")}
                </a>
              </div>

              <div
                style={{
                  ["--enter-y" as string]: "12px",
                  ["--enter-dur" as string]: "550ms",
                  ["--enter-delay" as string]: "460ms",
                }}
                className="landing-enter-up mt-9 flex flex-wrap items-center justify-center gap-3.5 text-muted-foreground lg:justify-start"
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
                ["--enter-y" as string]: "36px",
                ["--enter-dur" as string]: "750ms",
                ["--enter-delay" as string]: "260ms",
              }}
              className="landing-enter-up relative mx-auto w-full max-w-[330px] sm:max-w-[350px] lg:col-span-5"
            >
              <PhoneFrame>
                <DemoPublicProfile compact showCover showQrButton />
              </PhoneFrame>
              <div
                style={{
                  ["--enter-y" as string]: "16px",
                  ["--enter-dur" as string]: "600ms",
                  ["--enter-delay" as string]: "480ms",
                }}
                className="landing-enter-up tactile-card absolute bottom-4 -start-3 z-20 hidden items-center gap-3 rounded-xl border border-border bg-surface p-3 text-start shadow-2xl sm:flex lg:-start-6"
              >
                <DemoQr size={72} />
                <div className="pe-2">
                  <p className="text-sm font-medium">{t("Scan to open")}</p>
                  <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                    /sara.designs
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Architectural Specs Strip */}
          <dl className="mt-14 grid grid-cols-2 border-y border-border sm:grid-cols-4">
            {HERO_SPECS.map((spec, index) => (
              <div
                key={spec.label}
                className={`py-5 ${index % 2 === 1 ? "border-s border-border ps-5 sm:ps-6" : "pe-4"} ${
                  index >= 2 ? "border-t border-border sm:border-t-0 sm:border-s sm:ps-6" : ""
                } ${index === 1 ? "sm:pe-6" : ""}`}
              >
                <dt className="text-xs text-muted-foreground">{t(spec.label)}</dt>
                <dd
                  className="mt-1 font-display text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
                  dir="ltr"
                >
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 3. Live Interactive Showcase (BrowserFrame + DemoPublicProfile) */}
        <section className="border-t border-border bg-surface/28">
          <div className="w-full px-5 py-20 sm:px-8 lg:px-14 lg:py-24 xl:px-20">
            <SectionHead
              center
              eyebrow="Interactive preview"
              title="One profile. Live theme switching"
              body="Preview how the public page responds in real time — pick a ready-made theme below to update the background, card gradient, typography and icon colors"
            />

            <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
              {LANDING_THEME_PRESETS.map((preset) => {
                const active = preset.id === activeTheme.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setActiveThemeId(preset.id)}
                    aria-pressed={active}
                    className={`min-h-10 shrink-0 cursor-pointer rounded-lg border px-4 py-2 text-xs font-medium whitespace-nowrap transition-[transform,background-color,border-color,color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] ${
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                        : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                    }`}
                  >
                    {t(preset.label)}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setPreviewCover((current) => !current)}
                aria-pressed={previewCover}
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium whitespace-nowrap text-foreground transition-[transform,border-color] duration-150 hover:border-primary/50 active:scale-[0.97]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{t("Cover banner")}:</span>
                <span className="text-primary">{t(previewCover ? "Visible" : "Hidden")}</span>
              </button>

              <button
                type="button"
                onClick={() => setPreviewQrButton((current) => !current)}
                aria-pressed={previewQrButton}
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium whitespace-nowrap text-foreground transition-[transform,border-color] duration-150 hover:border-primary/50 active:scale-[0.97]"
              >
                <QrCodeIcon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{t("Public QR button")}:</span>
                <span className="text-primary">{t(previewQrButton ? "Visible" : "Hidden")}</span>
              </button>
            </div>

            <ScrollReveal className="relative mt-8">
              <BrowserFrame url="tinki.app/sara.designs" className="mx-auto w-full max-w-6xl">
                <DemoPublicProfile
                  theme={activeTheme}
                  showCover={previewCover}
                  showQrButton={previewQrButton}
                />
              </BrowserFrame>
            </ScrollReveal>
          </div>
        </section>

        {/* 4. Asymmetric Capabilities Bento */}
        <section id="features" className="scroll-mt-20 border-t border-border">
          <div className="w-full px-5 py-20 sm:px-8 lg:px-14 lg:py-24 xl:px-20">
            <SectionHead
              eyebrow="Everything your page can do"
              title="Built for every detail visitors see"
              body="From the cover banner and social icon order to QR scan checks and visitor countries, every tool works together in one workspace"
            />

            <div className="mt-12 grid overflow-hidden rounded-xl border border-border bg-surface/45 lg:grid-cols-12">
              {/* 01: 16 Socials + 19-Icon Custom Links + Drag Order + Visibility */}
              <ScrollReveal className="flex min-w-0 flex-col justify-between border-b border-border p-5 transition-colors hover:bg-surface/65 sm:p-8 lg:col-span-7 lg:border-e">
                <div className="min-w-0">
                  <span className="font-mono text-xs font-medium text-primary tabular-nums">
                    01.
                  </span>
                  <h3 className="mt-2 font-display text-xl font-semibold sm:text-2xl">
                    {t("Social profiles & custom links")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t("Connect 16 social networks plus website, phone and email links")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Drag rows to set your icon order, pick from 19 link icons, and flip individual links on or off without losing saved details",
                    )}
                  </p>
                </div>

                <div className="mt-6 min-w-0 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {SOCIAL_PLATFORMS.map((platform) => {
                      const active = platform.key === selectedPlatform.key;
                      return (
                        <button
                          key={platform.key}
                          type="button"
                          onClick={() => setSelectedPlatformKey(platform.key)}
                          onMouseEnter={() => setSelectedPlatformKey(platform.key)}
                          aria-pressed={active}
                          aria-label={platform.label}
                          title={platform.label}
                          className={`grid h-10 w-10 cursor-pointer place-items-center rounded-lg border transition-[transform,border-color,background-color,color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-95 ${
                            active
                              ? "border-primary bg-primary/15 text-primary shadow-xs"
                              : "border-border bg-background text-muted-foreground hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary"
                          }`}
                        >
                          <SocialIcon platform={platform.key} className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border bg-background/80 px-3.5 py-2.5 text-xs">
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

                  <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
                    {DEMO_LINK_ROWS.map((row) => {
                      const RowIcon =
                        row.linkType === "email"
                          ? Mail
                          : row.linkType === "phone"
                            ? Phone
                            : BriefcaseBusiness;
                      return (
                        <div key={row.title} className="flex items-center gap-3 px-3.5 py-2.5">
                          <GripVertical
                            className="h-4 w-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border bg-surface text-primary">
                            <RowIcon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{t(row.title)}</p>
                            <p
                              className="truncate font-mono text-xs text-muted-foreground"
                              dir="ltr"
                            >
                              {row.detail}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-medium text-primary">
                            {t("Active")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </ScrollReveal>

              {/* 02: Cover Banner Focal Crop + Avatar + Public QR Button */}
              <ScrollReveal
                delay={60}
                className="flex min-w-0 flex-col justify-between border-b border-border p-5 transition-colors hover:bg-surface/65 sm:p-8 lg:col-span-5"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-medium text-primary tabular-nums">
                    02.
                  </span>
                  <h3 className="mt-2 font-display text-xl font-semibold sm:text-2xl">
                    {t("Cover banners & public QR button")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t("Stand out before visitors scroll")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Upload a profile picture and cover banner with adjustable horizontal and vertical focus, and toggle the quick-share QR button right on your public page",
                    )}
                  </p>
                </div>

                <div className="tactile-card mt-6 overflow-hidden rounded-lg border border-border bg-background">
                  <div className="relative aspect-[851/315] overflow-hidden border-b border-border">
                    <img
                      src="/presets/geometric.svg"
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 ease-out hover:scale-105"
                    />
                    <span className="absolute start-3 top-3 grid h-8 w-8 place-items-center rounded-lg border border-border bg-background/85 text-foreground backdrop-blur">
                      <QrCodeIcon className="h-4 w-4 text-primary" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="-mt-7 flex flex-wrap items-end justify-between gap-2 px-4 pb-3">
                    <img
                      src={demoProfileAvatar}
                      alt=""
                      className="relative z-10 h-14 w-14 rounded-full border-2 border-background object-cover"
                    />
                    <span
                      className="font-mono text-xs text-muted-foreground tabular-nums"
                      dir="ltr"
                    >
                      {t("Focal crop")} · 50% / 48%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
                    <span>{t("Public QR button")}</span>
                    <span className="font-medium text-primary">{t("Visible")}</span>
                  </div>
                </div>
              </ScrollReveal>

              {/* 03: Five Languages & Arabic RTL */}
              <ScrollReveal
                delay={90}
                className="flex min-w-0 flex-col justify-between border-b border-border p-5 transition-colors hover:bg-surface/65 sm:p-6 lg:col-span-4 lg:border-e lg:border-b-0"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-medium text-primary tabular-nums">
                    03.
                  </span>
                  <h3 className="mt-2 font-display text-lg font-semibold">
                    {t("Five languages with Arabic RTL")}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-foreground/90">
                    {t("Speak every visitor's language")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Switch instantly between English, Français, Español, Deutsch and العربية in the header or Settings with automatic right-to-left layout support",
                    )}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {SUPPORTED_LANGUAGES.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setLang(item.code)}
                      aria-pressed={lang === item.code}
                      className={`min-h-10 shrink-0 cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-[transform,border-color,background-color,color] duration-150 active:scale-[0.97] ${
                        lang === item.code
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      }`}
                    >
                      <span lang={item.code}>{item.label}</span>
                    </button>
                  ))}
                </div>
              </ScrollReveal>

              {/* 04: Safety Checks */}
              <ScrollReveal
                delay={120}
                className="flex min-w-0 flex-col justify-between border-b border-border p-5 transition-colors hover:bg-surface/65 sm:p-6 lg:col-span-4 lg:border-e lg:border-b-0"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-medium text-primary tabular-nums">
                    04.
                  </span>
                  <h3 className="mt-2 font-display text-lg font-semibold">
                    {t("Safety checks before you publish")}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-foreground/90">
                    {t("Contrast & QR scan verification")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Get warned when text contrast is too low or a styled QR loses contrast, then fix readability in one click",
                    )}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-primary">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("Readable — scanned and verified")}</span>
                  </span>
                  <span className="shrink-0 font-medium text-verified">{t("1-click fix")}</span>
                </div>
              </ScrollReveal>

              {/* 05: Auth, Unsaved Exit Guards & Account Control */}
              <ScrollReveal
                delay={150}
                className="flex min-w-0 flex-col justify-between p-5 transition-colors hover:bg-surface/65 sm:p-6 lg:col-span-4"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-medium text-primary tabular-nums">
                    05.
                  </span>
                  <h3 className="mt-2 font-display text-lg font-semibold">
                    {t("Account & security control")}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-foreground/90">
                    {t("Stay signed in your way")}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(
                      "Sign in with Google or email, protect unsaved edits with exit guards, recover your password by email, or delete your account cleanly anytime",
                    )}
                  </p>
                </div>
                <div className="mt-5 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{t("My Information & Security")}</span>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* 5. Customization, Video Backgrounds & Interactive Typography Studio */}
        <section id="customization" className="scroll-mt-20 border-t border-border bg-surface/28">
          <div className="grid w-full items-center gap-14 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:px-14 lg:py-24 xl:px-20">
            <div className="min-w-0">
              <SectionHead
                eyebrow="Customization"
                title="Make every screen feel like you"
                body="Set ready-made themes in one tap or fine-tune page gradients, repeated pattern presets, uploaded looping videos, card colors and link icon palettes"
              />

              <div className="mt-8 divide-y divide-border border-y border-border">
                {BACKGROUND_MODES.map((mode) => {
                  const ModeIcon =
                    mode.key === "video" ? Film : mode.key === "pattern" ? ImageIcon : Sparkles;
                  return (
                    <div
                      key={mode.key}
                      className="flex items-start gap-4 rounded-sm px-2 py-4 transition-colors hover:bg-surface/40"
                    >
                      <ModeIcon
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="font-display text-sm font-semibold">{t(mode.label)}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {t(mode.summary)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 rounded-xl border border-border bg-background p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Type className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{t("Typography for name & bio")}</span>
                  </div>
                  <span
                    className="text-sm font-medium text-primary"
                    style={textTypographyStyle({
                      family: activeFont.family,
                      weight: activeFontWeight,
                      italic: activeFontItalic,
                    })}
                  >
                    {activeFont.label}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {t(
                    "Choose from 5 curated typefaces with custom weights, italic styles, colors and live contrast checking",
                  )}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {(
                    [
                      { weight: 400, label: "Normal" },
                      { weight: 600, label: "Semibold" },
                      { weight: 700, label: "Bold" },
                    ] as const
                  ).map((w) => {
                    const active = activeFontWeight === w.weight;
                    return (
                      <button
                        key={w.weight}
                        type="button"
                        onClick={() => setActiveFontWeight(w.weight)}
                        aria-pressed={active}
                        className={`min-h-8 cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border bg-surface/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        }`}
                      >
                        {t(w.label)}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setActiveFontItalic((prev) => !prev)}
                    aria-pressed={activeFontItalic}
                    className={`min-h-8 cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium italic transition-colors ${
                      activeFontItalic
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-surface/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    {t("Italic")}
                  </button>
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
                        className={`min-h-11 cursor-pointer rounded-lg border px-3 py-2 text-start transition-[transform,border-color,background-color] duration-150 active:scale-[0.98] ${
                          selected
                            ? "border-primary bg-primary/10"
                            : "border-border bg-surface/50 hover:border-primary/40"
                        }`}
                      >
                        <p
                          className="text-sm"
                          style={textTypographyStyle({
                            family: font.family,
                            weight: selected ? activeFontWeight : 600,
                            italic: selected ? activeFontItalic : false,
                          })}
                        >
                          {font.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{t(font.sample)}</p>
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
                  bg: "linear-gradient(160deg, oklch(0.45 0.12 196), oklch(0.18 0.03 255))",
                  label: "Gradient",
                  isVideo: false,
                },
                {
                  bg: "url('/presets/geometric.svg') center / cover no-repeat, #111827",
                  label: "Photo preset",
                  isVideo: false,
                },
                {
                  bg: "radial-gradient(circle at top, oklch(0.62 0.14 70), oklch(0.18 0.03 260))",
                  label: "Looping video",
                  isVideo: true,
                },
              ].map((card, i) => (
                <figure
                  key={card.label}
                  className={`mx-auto w-full max-w-[220px] sm:max-w-none ${i === 1 ? "sm:translate-y-6" : ""}`}
                >
                  <div
                    className="tactile-card relative aspect-[9/16] rounded-2xl border border-border p-2.5 sm:p-3"
                    style={{ background: card.bg }}
                  >
                    {card.isVideo && (
                      <span className="absolute end-4 top-4 text-white/80" aria-hidden="true">
                        <Film className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div className="flex h-full flex-col items-center rounded-xl bg-background/85 p-2.5 pt-4 sm:p-3 sm:pt-5">
                      <span className="h-9 w-9 shrink-0 rounded-full bg-secondary ring-2 ring-primary/50 sm:h-10 sm:w-10" />
                      <span className="mt-3 h-2 w-3/4 max-w-16 rounded-full bg-foreground/70" />
                      <span className="mt-2 h-1.5 w-4/5 max-w-20 rounded-full bg-muted-foreground/40" />
                      <div className="mt-4 flex gap-1.5">
                        {[0, 1, 2].map((d) => (
                          <span
                            key={d}
                            className="h-4 w-4 rounded-full bg-primary/70 sm:h-5 sm:w-5"
                          />
                        ))}
                      </div>
                      <span className="mt-4 h-4 w-full rounded-md bg-secondary sm:h-5" />
                      <span className="mt-2 h-4 w-full rounded-md bg-secondary sm:h-5" />
                    </div>
                  </div>
                  <figcaption className="mt-2.5 text-center text-xs text-muted-foreground">
                    {t(card.label)}
                  </figcaption>
                </figure>
              ))}
            </ScrollReveal>
          </div>
        </section>

        {/* 6. Interactive Branded QR Studio */}
        <section id="qr-studio" className="scroll-mt-20 border-t border-border">
          <div className="grid w-full items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-14 lg:py-24 xl:px-20">
            <ScrollReveal className="flex min-w-0 flex-col items-center">
              <div className="tactile-card flex w-full max-w-xs flex-col items-center gap-4 rounded-xl border border-border bg-surface p-5 shadow-xl sm:p-6">
                <DemoQr size={196} settings={qrSettings} />
                <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("Readable — scanned and verified")}</span>
                </div>
                <QrDownloadRow settings={qrSettings} />
              </div>
            </ScrollReveal>

            <div className="min-w-0">
              <SectionHead
                eyebrow="QR Studio"
                title="Your branded QR, verified to scan"
                body="Click a preset, dot shape or corner eye below — the center Tinki logo automatically adapts to your chosen QR color inside a clean medallion"
              />

              <div className="mt-8 space-y-5 rounded-xl border border-border bg-surface/55 p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("Quick styles")}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {LANDING_QR_PRESETS.map((preset) => {
                      const active = matchedQrPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setQrSettings((curr) => ({ ...curr, ...preset.patch }));
                          }}
                          aria-pressed={active}
                          className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-[transform,border-color,background-color,color] duration-150 active:scale-[0.97] ${
                            active
                              ? "border-primary bg-primary/15 text-primary"
                              : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-xs border border-border"
                            style={{ backgroundColor: preset.patch.foregroundColor }}
                            aria-hidden="true"
                          />
                          {t(preset.label)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("Dot shape")}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {LANDING_DOT_SHAPES.map((shape) => {
                      const active = qrSettings.moduleShape === shape.value;
                      return (
                        <button
                          key={shape.value}
                          type="button"
                          onClick={() =>
                            setQrSettings((curr) => ({ ...curr, moduleShape: shape.value }))
                          }
                          aria-pressed={active}
                          className={`min-h-9 shrink-0 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-[transform,border-color,background-color,color] duration-150 active:scale-[0.97] ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          }`}
                        >
                          {t(shape.label)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("Corner shape")}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {LANDING_EYE_SHAPES.map((eye) => {
                      const active = qrSettings.eyeShape === eye.value;
                      return (
                        <button
                          key={eye.value}
                          type="button"
                          onClick={() =>
                            setQrSettings((curr) => ({ ...curr, eyeShape: eye.value }))
                          }
                          aria-pressed={active}
                          className={`min-h-9 shrink-0 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-[transform,border-color,background-color,color] duration-150 active:scale-[0.97] ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          }`}
                        >
                          {t(eye.label)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <ul className="mt-6 grid gap-2.5 text-sm sm:grid-cols-2">
                {[
                  "Logo tinted dynamically to match QR color",
                  "Profile photo medallion centered at top",
                  "Real scan verification before saving",
                  "High-resolution PNG download",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-muted-foreground">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{t(item)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 7. Analytics */}
        <section id="analytics" className="scroll-mt-20 border-t border-border bg-surface/28">
          <div className="grid w-full items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.78fr_1.22fr] lg:px-14 lg:py-24 xl:px-20">
            <SectionHead
              eyebrow="Analytics"
              title="Know who visits and where from"
              body="See profile views, social icon taps, custom link clicks and visitor countries — while your own preview visits are never counted"
            />
            <ScrollReveal delay={100} className="min-w-0">
              <AnalyticsMock />
              <p className="mt-3 text-xs text-muted-foreground">
                {t("Illustration with sample numbers — not real user data")}
              </p>
            </ScrollReveal>
          </div>
        </section>

        {/* 8. Three Steps & Eight-Module Workspace */}
        <section id="how-it-works" className="scroll-mt-20 border-t border-border">
          <div className="w-full px-5 py-20 sm:px-8 lg:px-14 lg:py-24 xl:px-20">
            <SectionHead
              eyebrow="How it works"
              title="Live in three steps"
              body="Everything you manage after signing in lives in one clean workspace"
            />

            <ol className="mt-12 grid gap-8 md:grid-cols-3">
              {WORKFLOW_STEPS.map((s, i) => (
                <ScrollReveal key={s.title} delay={i * 70}>
                  <li className="border-t border-border pt-6">
                    <span className="font-display text-sm font-semibold text-primary tabular-nums">
                      0{i + 1}.
                    </span>
                    <h3 className="mt-3 font-display text-xl font-semibold">{t(s.title)}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {t(s.body)}
                    </p>
                  </li>
                </ScrollReveal>
              ))}
            </ol>

            <ScrollReveal className="mt-16">
              <p className="font-mono text-xs font-semibold text-primary">
                {t("Eight focused sections in one dashboard")}
              </p>
              <div className="mt-4 grid overflow-hidden rounded-xl border border-border bg-surface/40 sm:grid-cols-2 lg:grid-cols-4">
                {DASHBOARD_MODULES.map((mod, idx) => {
                  const Icon = MODULE_ICONS[mod.id as keyof typeof MODULE_ICONS];
                  return (
                    <motion.div
                      key={mod.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{
                        duration: 0.45,
                        delay: idx * 0.035,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="group/mod border-b border-border p-5 transition-colors hover:bg-surface/80 sm:border-e"
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className="h-4 w-4 shrink-0 text-primary transition-transform duration-150 group-hover/mod:scale-110"
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-sm font-semibold">{t(mod.title)}</h3>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                        {t(mod.body)}
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 9. Interactive FAQ Accordion */}
        <section id="faq" className="scroll-mt-20 border-t border-border bg-surface/28">
          <div className="w-full px-5 py-20 sm:px-8 lg:px-14 lg:py-24 xl:px-20">
            <SectionHead eyebrow="FAQ" title="Questions, answered" />
            <ScrollReveal className="mt-12 grid gap-x-10 lg:grid-cols-2">
              {faqColumns.map((column, colIdx) => (
                <Accordion
                  key={colIdx}
                  type="single"
                  collapsible
                  className="border-t border-border"
                >
                  {column.map(([q, a]) => (
                    <AccordionItem key={q} value={q} className="border-b border-border">
                      <AccordionTrigger className="min-h-14 py-5 text-start font-display text-base font-semibold hover:text-primary hover:no-underline">
                        {t(q)}
                      </AccordionTrigger>
                      <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                        {t(a)}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              ))}
            </ScrollReveal>
          </div>
        </section>

        {/* 10. Final CTA */}
        <section className="border-t border-border">
          <ScrollReveal className="w-full px-5 py-20 sm:px-8 lg:px-14 xl:px-20">
            <div className="tactile-card flex flex-col items-start justify-between gap-8 rounded-xl border border-border bg-surface p-6 sm:p-12 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-semibold text-balance sm:text-4xl">
                  {t("Ready to bring every link together?")}
                </h2>
                <p className="mt-3 text-muted-foreground">
                  {t("Set up your page, style your QR code and share one link everywhere")}
                </p>
                <div className="mt-6 hidden max-w-sm sm:block">
                  <ShareStrip />
                </div>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="btn-final group h-12 rounded-lg bg-primary px-7 text-sm font-semibold whitespace-nowrap text-primary-foreground shadow-lg shadow-primary/15 hover:bg-primary/90"
                >
                  {primaryCta}
                </Button>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>

      {/* 11. Quiet Footer */}
      <footer className="relative z-10 border-t border-border bg-background/95">
        <div className="grid w-full gap-10 px-5 py-14 sm:grid-cols-[1.5fr_1fr_1fr] sm:px-8 lg:px-14 xl:px-20">
          <div>
            <Link to="/" className="inline-flex items-center">
              <TinkiBrand size="lg" />
            </Link>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">
              {t(
                "One personal page for social profiles, custom links, covers, analytics and QR codes",
              )}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium">{t("Product")}</p>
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
            <p className="text-sm font-medium">{t("Account")}</p>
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
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-6 text-xs text-muted-foreground sm:px-8 lg:px-14 xl:px-20">
          <p>
            © {new Date().getFullYear()} Tinki {t("All rights reserved")}
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground transition-[transform,border-color,color] duration-150 hover:border-primary/45 hover:text-foreground active:scale-95"
          >
            <ArrowUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{t("Back to top")}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
