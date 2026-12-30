<div align="center">

<img src="public/assets/tinki-logo.svg" alt="Tinki Logo" height="44" />

# Tinki — One Link for Everywhere You Show Up

**A customizable digital identity, link hub, verified QR studio, and real-time analytics platform built to make sharing everything about you effortless.**

[![Live App](https://img.shields.io/badge/App-Tinki-38BDF8?style=flat-square)](https://tinki-my.ai.studio)
[![Built with React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TanStack Start](https://img.shields.io/badge/TanStack-Start%20%2B%20Router-FF4154?style=flat-square)](https://tanstack.com)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com)
[![Languages](<https://img.shields.io/badge/Languages-EN%20%7C%20FR%20%7C%20ES%20%7C%20DE%20%7C%20AR%20(RTL)-10B981?style=flat-square>)](#5-languages--native-arabic-rtl)

</div>

---

## Table of Contents

1. [What is Tinki?](#-what-is-tinki)
2. [Screenshots Showcase](#-screenshots-showcase)
3. [Problems Tinki Solves](#-problems-tinki-solves)
4. [Why Tinki Is Better Than an NFC Card](#-why-tinki-is-better-than-an-nfc-card)
5. [Real-World Use Cases](#-real-world-use-cases)
6. [Complete Feature Breakdown](#-complete-feature-breakdown)
   - [Public Profile Page & Visitor Experience](#1-public-profile-page--visitor-experience)
   - [16 Social Platforms + Custom Links Studio](#2-16-social-platforms--custom-links-studio)
   - [Visual Appearance & Typography Studio](#3-visual-appearance--typography-studio)
   - [Customizable QR Code Studio (with Live Scan Verification)](#4-customizable-qr-code-studio-with-live-scan-verification)
   - [Real-Time Analytics Dashboard](#5-real-time-analytics-dashboard)
   - [Public Page Visibility & Timed Pause Controls](#6-public-page-visibility--timed-pause-controls)
   - [5 Languages & Native Arabic RTL](#7-5-languages--native-arabic-rtl)
   - [Built-in AI Help Assistant, Notifications & PWA](#8-built-in-ai-help-assistant-notifications--pwa)
   - [Security, Privacy & Account Ownership](#9-security-privacy--account-ownership)
7. [Architecture & Tech Stack](#-architecture--tech-stack)
8. [Environment Variables](#-environment-variables)
9. [Local Development & Verification](#-local-development--verification)
10. [Project Structure](#-project-structure)

---

## What is Tinki?

**Tinki** brings all of your social profiles, direct contact links (websites, phone numbers, emails), custom branding, high-resolution QR code, and audience analytics into **one fast, personalized page** (`/@username`).

Instead of choosing one link for your Instagram bio, carrying fragile paper cards, or buying expensive programmable plastic cards that break when your details change, Tinki gives you a living identity card you control in real time—complete with live previews, built-in QR scan verification, 5 languages (including native Arabic RTL), visitor theme switching, and country-level analytics.

---

## Screenshots Showcase

### Landing Experience & Real-Time Theme Switcher

|                      Hero & Mobile Preview                       |                      Real-Time Theme & Appearance Showcase                       |
| :--------------------------------------------------------------: | :------------------------------------------------------------------------------: |
| ![Tinki Hero Desktop](docs/screenshots/landing-hero-desktop.png) | ![Tinki Interactive Theme Showcase](docs/screenshots/landing-theme-showcase.png) |

### Live Account Example (`@abdessamed`)

Captured directly from `@abdessamed` showing cover banner framing, floating icon pack decoration, verified badge, social grid, custom phone/email cards, top-corner language & theme controls, and centered footer actions:

|                         Desktop Public Profile                         |                             Mobile View                              |                        Instant Scannable QR Modal                        |
| :--------------------------------------------------------------------: | :------------------------------------------------------------------: | :----------------------------------------------------------------------: |
| ![Public Profile Desktop](docs/screenshots/public-profile-desktop.png) | ![Public Profile Mobile](docs/screenshots/public-profile-mobile.png) | ![Public Profile QR Modal](docs/screenshots/public-profile-qr-modal.png) |

### Built-In QR Studio & Analytics

|  Interactive QR Studio (1024px Export & Scan Check)  |             Visitor & Country Analytics Dashboard              |
| :--------------------------------------------------: | :------------------------------------------------------------: |
| ![QR Studio](docs/screenshots/landing-qr-studio.png) | ![Analytics Dashboard](docs/screenshots/landing-analytics.png) |

---

## Problems Tinki Solves

| Everyday Problem                                                                                                                          | How Tinki Solves It                                                                                                                                                                                             |
| :---------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Scattered online presence** — People have to search your name separately on Instagram, LinkedIn, GitHub, TikTok, Discord, and WhatsApp. | Unifies **16 social networks** plus unlimited custom websites, direct phone calls, and one-tap emails behind a single `/@username` URL.                                                                         |
| **"One-link-in-bio" bottleneck** — Social apps only let you put one link in your profile header.                                          | Turns that single bio link into a rich, structured, draggable hub where you prioritize what visitors click first.                                                                                               |
| **Generic, soulless link lists** — Standard link-in-bio tools look identical and boring.                                                  | Lets you customize covers, avatars, 5 typefaces, gradients, curated patterns, looping videos, card surfaces, icon tints, and **369 floating icon decorations**.                                                 |
| **Broken or unreadable custom QR codes** — Stylized QR codes downloaded from random tools often fail to scan on low-contrast backgrounds. | Runs a **real-time decoder check (`jsqr`)** in the browser on your styled QR before allowing you to save, offering a **1-click readability fix**.                                                               |
| **No visibility into what actually works** — Paper cards, plain URLs, and raw social bios give zero feedback.                             | Tracks unique page views, clicks per social network, custom link clicks, weekly volume, and **visitor countries**—while automatically excluding your own visits.                                                |
| **Privacy when you need a break** — Deleting links or your account just to stop sharing temporarily is destructive.                       | Includes a **Public Page Status** toggle in Settings to pause your link and QR code for **1 hour, 24 hours, 7 days, a custom date/time, or indefinitely**—and automatically restores it when the timer expires. |
| **Language & RTL friction** — International audiences struggle with English-only profile pages.                                           | Supports **English, Français, Español, Deutsch, and العربية** across the entire app, including complete right-to-left (RTL) layout mirroring and a visitor language picker right on your public card.           |

---

## Why Tinki Is Better Than an NFC Card

Physical NFC business cards became popular for "tap-to-share" networking—but in everyday life they introduce hardware, compatibility, cost, and privacy limits that Tinki eliminates completely.

| Comparison                        | Traditional NFC Card                                                                                                                      | **Tinki**                                                                                                                                            |
| :-------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hardware Required**             | Requires carrying a physical plastic/metal card everywhere you go. If you leave it at home or run out, you cannot share.                  | **Zero hardware.** Lives on any phone, laptop, bio link, email signature, resume PDF, slide deck, or sticker.                                        |
| **Compatibility**                 | Fails on older phones, phones with NFC disabled, thick/MagSafe metal cases, or users who don't know where their phone's NFC antenna sits. | **100% universal.** Works via a short URL or a standard camera QR scan on every iOS and Android device on earth.                                     |
| **Remote & Online Sharing**       | Useless over Zoom, Discord, WhatsApp, Instagram DMs, TikTok bios, YouTube descriptions, or LinkedIn posts.                                | **Built for both in-person and online.** Share your `/@username` link digitally or pop open your QR button face-to-face.                             |
| **Multi-Person Sharing**          | Only works 1-on-1 at arm's length.                                                                                                        | **Share with 1 person or 10,000 simultaneously**—on stage slides, posters, storefronts, or live streams.                                             |
| **Updates & Edits**               | Static cards or locked vendor apps require buying/re-encoding cards or paying recurring SaaS fees.                                        | **Instant real-time updates** from your phone or computer—edit links, themes, cover photos, or typography anytime.                                   |
| **Temporary Privacy Control**     | Once someone has your card or NFC payload, they can open it forever unless the vendor shuts your account down.                            | **Timed Public Page Pause:** Disable both your link and QR code for a custom duration or until you re-enable it, with real-time restoration.         |
| **Analytics & Audience Insights** | Most basic NFC tags offer zero analytics or charge extra monthly subscriptions just to count taps.                                        | **Free built-in analytics:** Track views, social platform clicks, custom link clicks, weekly trends, and audience countries (owner visits excluded). |
| **Design Freedom & Localization** | Usually points to a rigid template or a plain `.vcf` contact popup in one language.                                                       | Full design studio (covers, 8 icon packs, looping video, 5 fonts, verified badge colors) + **5 languages with visitor switching & light/dark mode**. |
| **Cost**                          | $15–$80+ per card plus shipping and replacement costs.                                                                                    | **Free, instant, and infinitely reusable**—plus exportable as a 1024px PNG QR code for print whenever you want.                                      |

> **Already own an NFC card or sticker?**
> Point your NFC tag directly to your Tinki URL (`https://tinki-my.ai.studio/@yourusername`). Tinki instantly upgrades any basic NFC chip into a dynamic, customizable, multilingual, analytics-backed profile with remote pause/resume control.

---

## Real-World Use Cases

- **Founders, Creators & Freelancers:** Put one clean link in every social bio (`Instagram`, `TikTok`, `X`, `YouTube`, `Threads`) with direct `Work with me` email and booking links at the top.
- **Developers & Designers:** Showcase `GitHub`, `LinkedIn`, portfolio websites, and custom contact buttons styled with `JetBrains Mono` or `Space Grotesk` and tech-themed icon packs.
- **Gamers & Streamers:** Connect `Twitch`, `Discord`, `Steam`, `Epic Games`, `YouTube`, and `Reddit` in one unified gaming card.
- **Local Businesses, Cafés, Restaurants & Studios:** Print your verified **1024px high-resolution QR code** on menus, receipts, packaging, or storefront windows—even link directly to Google Maps locations, phone bookings, and Wi-Fi/menu pages.
- **Events, Conferences & Networking:** Keep the QR button accessible right on your public card or phone home screen (installed as a PWA), let attendees scan in seconds, and monitor which countries and platforms generated the most engagement afterward.
- **Resumes & Job Applications:** Place your Tinki short link and crisp QR code on your CV so recruiters can jump straight to your `LinkedIn`, `GitHub`, portfolio, email, or phone in one tap.

---

## Complete Feature Breakdown

### 1. Public Profile Page & Visitor Experience

- **Personalized URL:** Clean shareable route (`/@username`, case-insensitive with optional `@` normalization).
- **Interactive Profile Card (`src/components/ProfileCard.tsx`):** Smooth 3D card tilt option, responsive header with 851:315 cover banner + circular avatar + verified check badge.
- **On-Page Controls (`src/routes/$username.tsx`):**
  - **Top-Corner Language Menu (`PublicLanguageMenu`):** Always visible above the fold so any visitor can translate the page into `English`, `Français`, `Español`, `Deutsch`, or `العربية` (RTL).
  - **Top-Corner Theme Toggle (`ThemeToggle`):** Lets visitors switch between light and dark mode with smooth circular reveal transitions; the `"Powered by Tinki"` footer text link automatically adapts its color for light/dark themes and custom dark/light backgrounds.
  - **Quick QR Modal Button:** Optional top-corner QR trigger on the card (`show_qr_button`) opens a centered modal with your styled QR code, avatar medallion, and 1-click **1024px PNG** download.
- **Dynamic OpenGraph & Twitter Cards (`src/server/og-image.server.ts` & `src/lib/og-meta.ts`):** Generates live profile JPEG preview cards (`/api/og/:username.jpg`) for WhatsApp, iMessage, X, Discord, and LinkedIn unfurls—and automatically masks metadata when a page is paused.

### 2. 16 Social Platforms + Custom Links Studio

- **16 Supported Social Platforms (`src/lib/social-platforms.ts`):**
  `Instagram`, `Facebook`, `TikTok`, `Snapchat`, `LinkedIn`, `X`, `YouTube`, `WhatsApp`, `Telegram`, `Discord`, `GitHub`, `Steam`, `Epic Games`, `Threads`, `Reddit`, `Twitch`.
- **Per-Platform Visibility & Validation:** Smart URL normalization/host verification plus individual toggles to hide or show any social link without deleting it.
- **Custom Links Manager (`src/components/dashboard/MyLinksManager.tsx`):**
  - Three dedicated link types: **Website (`https://`)**, **Phone (`tel:`)**, and **Email (`mailto:`)**.
  - **19 Crisp Icons** (`Website`, `Portfolio`, `Email`, `Phone`, `Store`, `Shopping`, `Music`, `Video`, `Camera`, `Code`, `Document`, `Education`, `Location`, `Calendar`, `Link`, `Favorite`, `Gaming`, `Book`, `Star`).
  - **Drag-and-Drop Reordering** powered by `@dnd-kit` and instant pause/resume per link.

### 3. Visual Appearance & Typography Studio

Built inside **Customize profile** (`src/components/dashboard/ProfileAppearanceEditor.tsx`) with live desktop/mobile preview framing:

- **Page Canvas Modes:**
  - **Solid colors** or **Linear / Radial gradients** with custom angle slider (`0°–360°`).
  - **Curated SVG presets** (`Floral`, `Geometric`, `Clouds`) or custom uploaded photos (`Cover` or `Repeat` tile mode).
  - **Looping Video Backgrounds** (`MP4`, `WebM`, `MOV` up to `5 MB`) via `<PageBackgroundVideo />`.
- **Card Surface & Icon Styling:** Customize card surface (Default adaptive, Solid, Linear, Radial) plus custom social icon colors and icon badge backgrounds.
- **Typography Studio:** **5 Typefaces** (`Space Grotesk`, `DM Sans`, `Playfair Display`, `JetBrains Mono`, `Oswald`), **5 Weights** (`300`–`700`), `Normal` / `Italic` styles, and custom name & bio colors.
- **8 Floating Profile Icon Packs (369 Icons):** Decorate the space around your avatar with themed icons across 8 searchable packs and 8 tint presets (`Auto`, `Frost`, `Sky`, `Rose`, `Lavender`, `Amber`, `Mint`, `Ink`) or any custom hex tint (`src/lib/profile-icon-packs.ts`).
- **Cover Focal Framing & Profile Media (`src/components/dashboard/ProfileDetailsForm.tsx`):** Upload avatar and cover photos with interactive X/Y focal percentage positioning (`cover_photo_x`, `cover_photo_y`) and staged Save/Cancel rollback protection.
- **Verified Badge Color Picker (`VerifiedBadgeColorPicker.tsx`):** Early supporters and verified profiles can choose from **7 curated badge colors** or pick any custom hex color from Settings.

### 4. Customizable QR Code Studio (with Live Scan Verification)

Built in **Customize QR Code** (`src/routes/dashboard.customize-qr-code.tsx` & `src/lib/qr-render.ts`):

- **5 Quick Presets:** `Classic`, `Soft`, `Dots`, `Elegant`, `Night`.
- **Geometry Customization:**
  - **5 Dot / Module Shapes:** `Square`, `Rounded`, `Dots`, `Classy`, `Diamond`.
  - **4 Corner Eye Shapes:** `Square`, `Rounded`, `Circle`, `Leaf`.
  - Custom foreground/background colors, quiet-zone margin (`0–8`), and error correction (`L`, `M`, `Q`, `H`).
- **Dynamic Branding:** Center Tinki mark automatically tints to match your foreground color, paired with a centered top avatar medallion when enabled.
- **Real-Time Readability Verification (`src/hooks/use-qr-readability.ts`):** Every edit is rasterized and scanned using `jsqr`. If contrast or styling prevents scanning, Tinki blocks unsafe saves and gives a **1-click Auto-Fix** so your printed QR codes always scan reliably.
- **Print-Ready Export:** Crisp **1024px × 1024px PNG** download preserving alpha rounding (`tests/qr-decode-21.test.ts`).

### 5. Real-Time Analytics Dashboard

Built in **Dashboard** (`src/routes/dashboard.index.tsx` & `src/lib/analytics.ts`):

- **Core Metrics:** `Profile Views`, `Social Clicks`, and `Custom Link Clicks` with animated numeric transitions.
- **Breakdowns:** Interactive **Clicks by Platform** chart and **Views by Country** breakdown resolved via request geolocation headers (`CF-IPCountry` / `X-Vercel-IP-Country` / `X-AppEngine-Country` / `CloudFront-Viewer-Country`).
- **Flexible Time Ranges:** Filter stats across `24h`, `7d`, `30d`, and `All time`.
- **Owner Visit Exclusion:** Signed-in owners and marked owner browsers are automatically excluded from inflating page views and link clicks, backed by server-side rate limiting and hourly deduplication.

### 6. Public Page Visibility & Timed Pause Controls

Built in **Settings → Public page** (`src/components/dashboard/PublicPageStatusControl.tsx` & `src/lib/public-page-status-logic.ts`):

- **Default Enabled:** Every public page starts active and shareable immediately.
- **One-Click Timed Pause Dialog:** Disabling opens a styled duration selector:
  - **1 hour**
  - **24 hours**
  - **7 days**
  - **Custom date & time**
  - **Until I turn it back on**
- **Real-Time Sync & Automatic Re-Enable:** Both Settings and active `/@username` pages listen via Firestore `onSnapshot` and auto-re-enable at exact expiry (`disabledUntil`), hiding/restoring social links, custom links, decorations, and OpenGraph previews across both `/username` and `?v=...` links immediately.

### 7. 5 Languages & Native Arabic RTL

Built on `LanguageProvider` (`src/lib/i18n.tsx` & `src/lib/i18n-{fr,es,de,ar}.ts`):

- **Supported Languages:** `English (en)`, `Français (fr)`, `Español (es)`, `Deutsch (de)`, `العربية (ar)`.
- **Full Arabic RTL Mirroring:** Automatically switches `dir="rtl"`, aligns navigation, forms, cards, dropdowns, floating chevrons, and directional icons cleanly across landing, dashboard, and public pages.
- **8 Accent Colors + Light/Dark/System Theme:** Choose from `Sky` (default), `Emerald`, `Ocean`, `Lavender`, `Rose`, `Amber`, `Teal`, or `Slate` alongside `Light`, `Dark`, or `System` mode (`src/lib/theme-utils.ts`).

### 8. Built-in AI Help Assistant, Notifications & PWA

- **Tinki Help Assistant (`src/components/dashboard/AccountHelpChat.tsx` & `src/server/help-chat.server.ts`):**
  - Powered by **Gemini** (`@google/genai`), strictly scoped to Tinki troubleshooting and account guides across all 5 languages.
  - Users can customize the **chatbot name** and choose from **10 assistant icons** (`HelpChatIcon.tsx`).
- **Notification Center & Real Web Push (`src/components/dashboard/NotificationCenter.tsx` & `src/components/dashboard/PushNotificationsSetting.tsx`):**
  - Tracks unread product announcements, system notices, and private feedback replies with mark-all-read and per-item dismissal.
  - Supports browser & home-screen **Web Push Alerts** via VAPID + Service Worker (`public/sw.js`) + PWA manifest (`public/manifest.webmanifest`), toggleable directly from Settings or the Notifications menu.
- **Feedback, Star Ratings & Admin Console (`dashboard.feedback.tsx` & `dashboard.feedbacks.tsx`):**
  - Users can submit categorized feedback and editable 5-star reviews.
  - Admin console includes live ratings stats, categorized filtering, private replies to users, and a **New Announcement Composer** that publishes live Firestore notices and broadcasts Web Push alerts.

### 9. Security, Privacy & Account Ownership

- **Authentication (`src/lib/auth.tsx`):** Firebase Auth with Google Sign-In (`signInWithPopup` + authorized-domain pre-checks) and Email/Password, plus password change and email recovery links.
- **Server-Proxied Media & Security Rules (`firestore.rules`):** Private user account records (`users/{uid}`) isolated from public profile reads; strict schema, ownership, and timestamp validation enforced in `firestore.rules` and verified by automated security-rule tests (`tests/firestore-rules-invariants.test.ts`).
- **Unsaved Edit Protection & Undo (`UndoProvider.tsx`):** Unsaved-change guards prevent accidental data loss when navigating away from edits.
- **Permanent Account Deletion (`dashboard.account.tsx` & `DELETE /api/auth/account`):** Users own their data completely and can permanently delete their profile, links, analytics, media, and authentication account anytime.

---

## Architecture & Tech Stack

- **Frontend Framework:** React 19, TypeScript, TanStack Start + TanStack Router (`src/routes/`), TanStack Query, Vite (`vite.config.ts`).
- **Styling & Motion:** Tailwind CSS v4, Radix UI / shadcn primitives (`src/components/ui/`), Lucide icons, Motion, Lenis smooth scroll.
- **Auth, Database & Media Storage:** Firebase Authentication & Cloud Firestore (`src/lib/firebase.ts`, `src/lib/firestore-repository.ts`, `firebase-applet-config.json`, `firestore.rules`) are the single source of truth in production.
- **Server API & SSR (`src/server/api-router.server.ts`, `src/server.ts`):**
  - Firestore-backed public reads, `/media/*` image/video streaming, rate-limited & IP-geolocated analytics ingestion (`POST /api/events`), Firebase Auth proxy (`/api/firebase-proxy/*`), dynamic OpenGraph image generation (`/api/og/:username.jpg`), Web Push delivery (`/api/push/*`), Gemini Help Chat (`/api/help-chat`), and full account deletion (`DELETE /api/auth/account`).
- **Offline Dev/Test Store:** `TinkiStore` (`src/server/local-fallback-store.server.ts`) is strictly disabled in production and activated only in non-production environments when `ENABLE_LOCAL_STORE=true`.

---

## Environment Variables

No secrets are committed to the repository. Copy `.env.example` to `.env` when running locally or configuring deployment secrets:

```sh
cp .env.example .env
```

| Variable                                                   | Purpose                                                                                              |
| :--------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| `APP_URL`                                                  | Canonical server origin URL (used for OG metadata and Web Push links).                               |
| `VITE_PUBLIC_APP_URL`                                      | Public origin exposed to the client for canonical share links.                                       |
| `AUTH_SECRET`                                              | HMAC session signing secret (`>= 32` characters; required in production).                            |
| `FIREBASE_API_KEY`                                         | Optional server override for the Firebase Web API key (defaults to `firebase-applet-config.json`).   |
| `FIREBASE_PROJECT_ID`                                      | Optional server override for the Firebase project ID (defaults to `firebase-applet-config.json`).    |
| `GEMINI_API_KEY`                                           | Server-side Gemini API key used by the built-in Help Assistant (`/api/help-chat`).                   |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Web Push VAPID keypair and `mailto:` contact subject for browser/mobile push alerts.                 |
| `TRUSTED_PROXY_HEADER`                                     | Optional single trusted reverse-proxy IP header (e.g. `cf-connecting-ip`, `x-vercel-forwarded-for`). |
| `ENABLE_LOCAL_STORE`                                       | Non-production only (`true` enables local JSON store in `TINKI_DATA_DIR`, ignored in production).    |
| `SEED_DEMO`                                                | Non-production only (`true` seeds a demo profile when `ENABLE_LOCAL_STORE=true`).                    |
| `TINKI_DATA_DIR`                                           | Directory for local JSON dev/test storage (default: `/tmp/tinki-data`).                              |

---

## Local Development & Verification

Install dependencies and start the development server on port `3000`:

```sh
npm install
npm run dev
```

Run tests, linting, and production build:

```sh
npm test          # Runs Vitest suite (84 test files / 440+ unit & invariant tests)
npm run lint      # Runs ESLint (including @firebase/eslint-plugin-security-rules)
npm run build     # Builds production TanStack Start / Vite bundle
npm start         # Serves the built app via .output/server/index.mjs
```

---

## Project Structure

```text
├── docs/
│   └── screenshots/          # README product & live account screenshots
├── public/
│   ├── assets/               # Tinki SVG logos & QR center emblem
│   ├── icons/                # PWA icons (192px, 512px, maskable)
│   ├── presets/              # Curated background patterns (floral, geometric, clouds)
│   ├── manifest.webmanifest  # Web App Manifest for mobile/desktop install
│   └── sw.js                 # Service Worker for Web Push notifications
├── src/
│   ├── assets/               # Bundled static assets
│   ├── components/           # Shared UI (ProfileCard, QrCode, PublicLanguageMenu, ThemeToggle)
│   │   ├── dashboard/        # Analytics, My Links, Appearance, QR Studio, Help Chat, Push, Status
│   │   ├── landing/          # Interactive landing showcase & motion components
│   │   └── ui/               # Radix UI / shadcn primitives
│   ├── hooks/                # Profile hooks & live jsqr readability verification
│   ├── lib/                  # Domain logic, validation, i18n (EN/FR/ES/DE/AR), theme, Firestore repo
│   ├── routes/               # TanStack Router pages (/, /$username, /login, /dashboard/*)
│   └── server/               # API router, OG image renderer, Gemini help chat, Web Push, local store
├── tests/                    # Vitest suites (QR decoding, spacing, design tokens, rules, i18n, push)
├── firebase-blueprint.json   # Firestore schema blueprint
├── firestore.rules           # Production Cloud Firestore security rules
└── package.json              # Scripts and dependencies
```
