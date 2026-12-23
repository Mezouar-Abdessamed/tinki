import type { CustomLinkType } from "@/lib/custom-links";
import type { FontFamilyKey, PageMediaType } from "@/lib/profiles";
import type { QrEyeShape, QrModuleShape, QrSettings } from "@/lib/qr-settings";
import { SOCIAL_PLATFORMS, type SocialKey } from "@/lib/profile-validation";

export const LANDING_NAV = [
  { href: "#features", label: "Features" },
  { href: "#customization", label: "Customization" },
  { href: "#qr-studio", label: "QR Studio" },
  { href: "#analytics", label: "Analytics" },
  { href: "#faq", label: "FAQ" },
] as const;

export type LandingThemePreset = {
  id: string;
  label: string;
  pageBg: string;
  pageImageUrl?: string;
  cardBg: string;
  iconColor: string;
  iconBgColor: string;
  nameColor: string;
  bioColor: string;
  nameFontFamily: FontFamilyKey;
};

export const LANDING_THEME_PRESETS: LandingThemePreset[] = [
  {
    id: "emerald",
    label: "Tinki Dark",
    pageBg: "radial-gradient(60% 60% at 50% 0%, rgba(16, 185, 129, 0.16), #0d111a 72%)",
    cardBg: "#171c28",
    iconColor: "#34d399",
    iconBgColor: "#232a3b",
    nameColor: "#f8fafc",
    bioColor: "#94a3b8",
    nameFontFamily: "display",
  },
  {
    id: "minimal",
    label: "Minimal",
    pageBg: "linear-gradient(180deg, #f4f4f5, #e4e4e7)",
    cardBg: "#ffffff",
    iconColor: "#18181b",
    iconBgColor: "#f4f4f5",
    nameColor: "#09090b",
    bioColor: "#52525b",
    nameFontFamily: "sans",
  },
  {
    id: "ocean",
    label: "Ocean",
    pageBg: "linear-gradient(135deg, #0ea5e9, #0f766e)",
    cardBg: "linear-gradient(135deg, #ecfeff, #cffafe)",
    iconColor: "#0f766e",
    iconBgColor: "#ffffff",
    nameColor: "#083344",
    bioColor: "#155e75",
    nameFontFamily: "sans",
  },
  {
    id: "sunset",
    label: "Sunset",
    pageBg: "linear-gradient(135deg, #f97316, #db2777)",
    cardBg: "linear-gradient(135deg, #fff7ed, #ffe4e6)",
    iconColor: "#9a3412",
    iconBgColor: "#ffffff",
    nameColor: "#431407",
    bioColor: "#9f1239",
    nameFontFamily: "serif",
  },
  {
    id: "forest",
    label: "Forest",
    pageBg: "linear-gradient(150deg, #14532d, #365314)",
    cardBg: "linear-gradient(135deg, #f0fdf4, #ecfccb)",
    iconColor: "#166534",
    iconBgColor: "#ffffff",
    nameColor: "#052e16",
    bioColor: "#3f6212",
    nameFontFamily: "condensed",
  },
  {
    id: "neon",
    label: "Neon",
    pageBg: "linear-gradient(135deg, #09090b, #3b0764)",
    cardBg: "linear-gradient(135deg, #18181b, #27272a)",
    iconColor: "#a3e635",
    iconBgColor: "#09090b",
    nameColor: "#a3e635",
    bioColor: "#e4e4e7",
    nameFontFamily: "mono",
  },
  {
    id: "geometric",
    label: "Geometric",
    pageBg: "url('/presets/geometric.svg') center / cover no-repeat, #111827",
    pageImageUrl: "/presets/geometric.svg",
    cardBg: "#111827",
    iconColor: "#2dd4bf",
    iconBgColor: "#1e293b",
    nameColor: "#f8fafc",
    bioColor: "#94a3b8",
    nameFontFamily: "display",
  },
];

export const HERO_SPECS = [
  { value: "16", label: "Social networks" },
  { value: "19", label: "Link icons" },
  { value: "5", label: "Languages (incl. RTL)" },
  { value: "1024px", label: "Print-ready QR export" },
] as const;

export const LANDING_QR_PRESETS: Array<{
  id: string;
  label: string;
  patch: Pick<QrSettings, "foregroundColor" | "backgroundColor" | "moduleShape" | "eyeShape">;
}> = [
  {
    id: "classic",
    label: "Classic",
    patch: {
      foregroundColor: "#0d1117",
      backgroundColor: "#ffffff",
      moduleShape: "square",
      eyeShape: "square",
    },
  },
  {
    id: "soft",
    label: "Soft",
    patch: {
      foregroundColor: "#0f766e",
      backgroundColor: "#ffffff",
      moduleShape: "rounded",
      eyeShape: "rounded",
    },
  },
  {
    id: "dots",
    label: "Dots",
    patch: {
      foregroundColor: "#1e293b",
      backgroundColor: "#ffffff",
      moduleShape: "dots",
      eyeShape: "circle",
    },
  },
  {
    id: "elegant",
    label: "Elegant",
    patch: {
      foregroundColor: "#3b0764",
      backgroundColor: "#fdf4ff",
      moduleShape: "classy",
      eyeShape: "leaf",
    },
  },
  {
    id: "night",
    label: "Night",
    patch: {
      foregroundColor: "#f8fafc",
      backgroundColor: "#0d1117",
      moduleShape: "rounded",
      eyeShape: "rounded",
    },
  },
];

export const LANDING_DOT_SHAPES: Array<{ value: QrModuleShape; label: string }> = [
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "dots", label: "Dots" },
  { value: "classy", label: "Classy" },
  { value: "diamond", label: "Diamond" },
];

export const LANDING_EYE_SHAPES: Array<{ value: QrEyeShape; label: string }> = [
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "circle", label: "Circle" },
  { value: "leaf", label: "Leaf" },
];

export const DEMO_LINK_ROWS: Array<{
  title: string;
  detail: string;
  linkType: CustomLinkType;
  enabled: boolean;
}> = [
  { title: "Portfolio", detail: "abdessamed/work", linkType: "link", enabled: true },
  { title: "Work with me", detail: "abdessamed@tinki.app", linkType: "email", enabled: true },
  { title: "Studio booking", detail: "+213 555 01 48", linkType: "phone", enabled: true },
];

export const FONT_SHOWCASE: Array<{ family: FontFamilyKey; label: string; sample: string }> = [
  { family: "display", label: "Space Grotesk", sample: "Modern geometric headings" },
  { family: "sans", label: "DM Sans", sample: "Clean everyday readability" },
  { family: "serif", label: "Playfair Display", sample: "Editorial serif warmth" },
  { family: "mono", label: "JetBrains Mono", sample: "Technical studio voice" },
  { family: "condensed", label: "Oswald", sample: "Bold condensed titles" },
];

export const BACKGROUND_MODES: Array<{
  key: PageMediaType | "gradient" | "pattern";
  label: string;
  summary: string;
}> = [
  {
    key: "gradient",
    label: "Solid & gradients",
    summary: "One clean tone or smooth linear and radial blends.",
  },
  {
    key: "pattern",
    label: "Photo & patterns",
    summary: "Curated textures, full-bleed photos, or repeating tiles.",
  },
  {
    key: "video",
    label: "Looping video",
    summary: "Subtle motion with MP4, WebM, or MOV clips up to 5 MB.",
  },
];

export const WORKFLOW_STEPS = [
  {
    title: "Claim your personal link",
    body: "Sign in with Google or email and lock in the username you'll share everywhere.",
  },
  {
    title: "Shape your page",
    body: "Add your socials, contact links, cover banner, colors, and typeface so it reflects your work.",
  },
  {
    title: "Share and track results",
    body: "Post one link or print your verified QR code, then watch real clicks and countries roll in.",
  },
] as const;

export const DASHBOARD_MODULES = [
  {
    id: "dashboard",
    title: "Dashboard",
    body: "Real-time visits, link clicks, top platforms, and audience countries with flexible date ranges",
  },
  {
    id: "profile",
    title: "My Profile",
    body: "Preview your live page, copy your share link, and download your QR code in one place",
  },
  {
    id: "links",
    title: "My Links",
    body: "16 social profiles plus direct website, phone, and email links with drag order and visibility toggles",
  },
  {
    id: "customize",
    title: "Customize profile",
    body: "Themes, card surfaces, 5 typefaces, icon palettes, and photo or looping video backgrounds",
  },
  {
    id: "qr",
    title: "Customize QR Code",
    body: "Presets, colors, 5 dot shapes, 4 corner eyes, adaptive center emblem, and live scan checks",
  },
  {
    id: "info",
    title: "My Information & Security",
    body: "Avatar, cover framing, name, bio, sign-in methods, and password recovery",
  },
  {
    id: "settings",
    title: "Settings",
    body: "Quick QR button toggle, 5-language switcher with Arabic RTL, theme mode, and page shortcuts",
  },
  {
    id: "account",
    title: "Account & Deletion",
    body: "Inspect your live page and permanently remove your account and data whenever you choose",
  },
] as const;

export const ANALYTICS_PLATFORM_MOCK: Array<{ key: SocialKey; label: string; value: number }> = [
  { key: "instagram", label: "Instagram", value: 184 },
  { key: "tiktok", label: "TikTok", value: 126 },
  { key: "github", label: "GitHub", value: 73 },
  { key: "youtube", label: "YouTube", value: 41 },
];

export const ANALYTICS_COUNTRY_MOCK: Array<{
  code: string;
  name: string;
  views: number;
  share: string;
}> = [
  { code: "DZ", name: "Algeria", views: 540, share: "42.1%" },
  { code: "FR", name: "France", views: 308, share: "24.0%" },
  { code: "CA", name: "Canada", views: 180, share: "14.0%" },
  { code: "DE", name: "Germany", views: 141, share: "11.0%" },
  { code: "ES", name: "Spain", views: 115, share: "8.9%" },
];

export const LANDING_FAQ: ReadonlyArray<readonly [string, string]> = [
  [
    "What is Tinki?",
    "Tinki turns your scattered profiles, direct links, and custom QR code into one personal page that actually looks like you.",
  ],
  [
    "Which social platforms are supported?",
    `Connect ${SOCIAL_PLATFORMS.length} networks including Instagram, TikTok, Facebook, Snapchat, LinkedIn, X, YouTube, WhatsApp, Telegram, Discord, GitHub, Steam, Epic Games, Threads, Reddit, and Twitch.`,
  ],
  [
    "What types of custom links can I add?",
    "Add websites, phone numbers, and email addresses with 19 clean icons. Drag to reorder and pause any link without losing your details.",
  ],
  [
    "Can I customize my cover, theme, fonts and background?",
    "Yes. Frame your cover banner, switch curated themes, choose from 5 typefaces, and style the canvas with solid tones, gradients, photos, or looping video.",
  ],
  [
    "How does QR code customization work?",
    "Pick a preset, colors, dot shapes, and corner eyes. The center Tinki emblem adapts automatically, and a live scan check verifies readability before you save.",
  ],
  [
    "What analytics does the dashboard track?",
    "See unique visitors, social icon clicks, custom link clicks, top platforms, and views by country — with your own browser visits automatically excluded.",
  ],
  [
    "Can visitors switch languages or use Arabic RTL?",
    "Yes. English, French, Spanish, German, and Arabic work across both the landing page and dashboard, including complete right-to-left Arabic mirroring.",
  ],
  [
    "Can I change my password or delete my account?",
    "Yes. Update your profile, manage sign-in methods, recover your password by email, or permanently delete your account right from your dashboard.",
  ],
];

/**
 * Exhaustive list of all English UI strings introduced or shown on the rebuilt
 * landing page & mockups. Used by tests/landing-i18n.test.ts to guarantee
 * zero missing keys in i18n-fr, i18n-es, i18n-de, and i18n-ar.
 */
export const LANDING_TRANSLATION_KEYS: readonly string[] = [
  ...LANDING_NAV.map((item) => item.label),
  "Features",
  "Customization",
  "QR Studio",
  "Analytics",
  "FAQ",
  "How it works",
  "Language",
  "Main",
  "Open menu",
  "Log in",
  "Dashboard",
  "Open your dashboard",
  "Create account",
  "See what it does",
  "One link for everything you share.",
  "Designed to look like you",
  "Put your 16 social accounts, direct contact links, and custom QR code on a single page — with real stats showing what clicks and where visitors come from.",
  "Supported platforms include",
  "all 16 platforms supported",
  "Scan to open",
  "Every detail visitors notice, built in",
  "From link order and cover framing to readable QR codes and country insights, every piece works in harmony so your page feels finished.",
  "One home for every link",
  "Connect 16 social platforms alongside websites, email, and phone.",
  "Drag to prioritize what visitors see first, choose from 19 clean icons, and pause any link without losing what you saved.",
  "Portfolio",
  "My online shop",
  "Work with me",
  "Studio booking",
  "Active",
  "Make a strong first impression",
  "Your header sets the tone before anyone scrolls.",
  "Frame your cover banner and avatar exactly where you want them, and keep a quick-share QR button within reach on every visit.",
  "Built for a global audience",
  "Five languages, native right-to-left.",
  "Switch seamlessly between English, Français, Español, Deutsch, and العربية — with full Arabic layout mirroring built right into every screen.",
  "Confidence before you share",
  "Readable text and verified QR scans.",
  "Tinki flags low contrast or hard-to-scan QR colors before you publish and fixes legibility with one click.",
  "Your page, on your terms",
  "Simple sign-in, full ownership.",
  "Sign in with Google or email, never lose edits by accident, reset passwords securely, or remove your account permanently anytime.",
  "See your page adapt in real time",
  "Switch between themes below to watch the background, card surface, typography, and icons update together — no guesswork before you publish.",
  "Public QR button",
  "Visible",
  "Hidden",
  ...LANDING_THEME_PRESETS.map((theme) => theme.label),
  "Give your page a voice of its own",
  "Start with a curated theme or shape every surface yourself — gradients, patterns, looping video, typefaces, and icon palettes.",
  "Typography for name & bio",
  "Choose from 5 curated typefaces with custom weights, italic styles, colors and live contrast checking",
  ...FONT_SHOWCASE.map((f) => f.sample),
  ...BACKGROUND_MODES.flatMap((m) => [m.label, m.summary]),
  "Gradient",
  "Photo preset",
  "Looping video",
  "A QR code people actually scan",
  "Customize colors, dot geometry, and corner shapes — the center emblem adapts automatically while keeping every scan fast and reliable.",
  "Quick styles",
  "Dot shape",
  "Corner shape",
  "Readable — scanned and verified",
  "Logo tinted dynamically to match QR color",
  "Profile photo medallion centered at top",
  "Real scan verification before saving",
  "High-resolution PNG download",
  "Download as PNG",
  ...LANDING_QR_PRESETS.map((p) => p.label),
  ...LANDING_DOT_SHAPES.map((s) => s.label),
  ...LANDING_EYE_SHAPES.map((e) => e.label),
  "Know what connects with your audience",
  "See who opened your page, which links earned clicks, and which countries tuned in — with your own visits automatically excluded.",
  "Illustration with sample numbers — not real user data",
  "Sample data",
  "Profile Views",
  "Social Clicks",
  "Custom Link Clicks",
  "Views this week",
  "Clicks by platform",
  "Views by Country",
  ...ANALYTICS_COUNTRY_MOCK.map((c) => c.name),
  "From blank page to live link in minutes",
  "No clutter, no complicated builders — just three clear steps from signup to sharing.",
  ...WORKFLOW_STEPS.flatMap((s) => [s.title, s.body]),
  ...DASHBOARD_MODULES.flatMap((m) => [m.title, m.body]),
  "Straight answers",
  ...LANDING_FAQ.flatMap(([q, a]) => [q, a]),
  "Give your audience one link worth clicking",
  "Build your page, style your QR code, and share everywhere you show up.",
  "Share",
  "One personal page for your links, your look, your QR code, and your audience.",
  "Product",
  "Account",
  "All rights reserved",
  "Powered by Tinki",
  "Show QR code",
  "Product designer in Algiers — portfolio, shop, and every link worth knowing.",
  "Cover banner",
  "Social networks",
  "Link icons",
  "Languages (incl. RTL)",
  "Print-ready QR export",
  "Focal crop",
  "Owner visits excluded",
  "1-click fix",
  "Preparing…",
  "Back to top",
];
