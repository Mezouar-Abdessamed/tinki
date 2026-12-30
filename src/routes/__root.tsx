import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { buttonVariants } from "@/components/ui/button";
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { LanguageProvider } from "@/lib/i18n";
import { THEME_INIT_SCRIPT, ThemeProvider } from "@/lib/theme";
import { isDynamicImportError, tryConsumeChunkReloadAllowance } from "@/lib/route-error-recovery";
import { CORE_UI_FONT_STYLESHEET } from "@/lib/font-loading";
import { DEFAULT_PUBLIC_APP_ORIGIN } from "@/lib/profile-query-keys";
import { MotionConfig } from "motion/react";

import { ElasticOverscroll } from "@/components/ElasticOverscroll";
import { UndoProvider } from "@/components/UndoProvider";

function NotFoundComponent() {
  return (
    <div className="public-shell flex min-h-dvh items-center justify-center px-6 py-10">
      <div className="public-card public-layer-2 tactile-card w-full max-w-md p-5 sm:p-7">
        <p className="font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
          404
        </p>
        <h1 className="mt-4 font-display text-xl font-semibold text-foreground">Page not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          That address doesn&apos;t lead anywhere — check the link or head back home.
        </p>
        <div className="mt-6">
          <Link to="/" className={buttonVariants({ className: "rounded-lg" })}>
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const isModuleFetchError = isDynamicImportError(error);

  useEffect(() => {
    if (isModuleFetchError && typeof window !== "undefined") {
      if (tryConsumeChunkReloadAllowance(window.sessionStorage)) {
        window.location.reload();
        return;
      }
    }
    console.error(error);
  }, [error, isModuleFetchError]);

  return (
    <div className="public-shell flex min-h-dvh items-center justify-center px-6 py-10">
      <div className="public-card public-layer-2 tactile-card w-full max-w-md p-5 sm:p-7">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {isModuleFetchError
            ? "A newer version just rolled out or your connection blinked. Reload to pick up where you left off."
            : "Something tripped on our side. Refresh the page or return home to continue."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              if (isModuleFetchError && typeof window !== "undefined") {
                window.location.reload();
                return;
              }
              router.invalidate();
              reset();
            }}
            className={buttonVariants({ className: "rounded-lg" })}
          >
            {isModuleFetchError ? "Reload page" : "Try again"}
          </button>
          <a
            href="/"
            className={buttonVariants({
              variant: "outline",
              className:
                "public-layer-3 rounded-lg bg-[var(--public-layer-3)] hover:bg-[var(--public-layer-3-hover)] dark:bg-[var(--public-layer-3)] dark:hover:bg-[var(--public-layer-3-hover)]",
            })}
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#0ea5e9" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Tinki" },
      { title: "Tinki — Every social link, one personal page" },
      {
        name: "description",
        content:
          "Turn scattered profiles into one link and a scannable QR code that reflects your style — with live visitor insights built in.",
      },
      { property: "og:site_name", content: "Tinki" },
      { property: "og:title", content: "Tinki — Every social link, one personal page" },
      {
        property: "og:description",
        content: "One memorable link and custom QR code for everywhere you show up online.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${DEFAULT_PUBLIC_APP_ORIGIN}/api/og/tinki.jpg` },
      { property: "og:image:secure_url", content: `${DEFAULT_PUBLIC_APP_ORIGIN}/api/og/tinki.jpg` },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Tinki — Every social link, one personal page" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Tinki — Every social link, one personal page" },
      {
        name: "twitter:description",
        content: "One memorable link and custom QR code for everywhere you show up online.",
      },
      { name: "twitter:image", content: `${DEFAULT_PUBLIC_APP_ORIGIN}/api/og/tinki.jpg` },
      { name: "twitter:image:width", content: "1200" },
      { name: "twitter:image:height", content: "630" },
      { name: "twitter:image:alt", content: "Tinki — Every social link, one personal page" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: CORE_UI_FONT_STYLESHEET,
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <UndoProvider>
                <ElasticOverscroll />
                {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
                <Outlet />
                <Toaster />
              </UndoProvider>
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
