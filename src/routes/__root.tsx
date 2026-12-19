import { WebsiteAppearanceProvider } from "@/lib/website-appearance";
import { websiteThemeBootstrap } from "@/lib/website-theme";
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
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { LanguageProvider } from "@/lib/i18n";
import { isDynamicImportError, tryConsumeChunkReloadAllowance } from "@/lib/route-error-recovery";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8 sm:p-10">
        <p className="font-mono text-xs font-semibold text-primary">Error 404</p>
        <h1 className="mt-3 font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
          404
        </h1>
        <h2 className="mt-4 font-display text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page you're looking for doesn't exist or has been moved
        </p>
        <div className="mt-7 border-t border-border pt-6">
          <Link
            to="/"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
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
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8 sm:p-10">
        <p className="font-mono text-xs font-semibold text-destructive">Unable to load</p>
        <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {isModuleFetchError
            ? "A newer version of the page is available or your connection dropped briefly. Reload to continue"
            : "Something went wrong on our end. You can try refreshing or head back home"}
        </p>
        <div className="mt-7 flex flex-wrap gap-2.5 border-t border-border pt-6">
          <button
            onClick={() => {
              if (isModuleFetchError && typeof window !== "undefined") {
                window.location.reload();
                return;
              }
              router.invalidate();
              reset();
            }}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {isModuleFetchError ? "Reload page" : "Try again"}
          </button>
          <a
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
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
      { title: "Tinki — All Your Socials. One Link" },
      {
        name: "description",
        content:
          "Create your personal social profile, share one link and a QR code, and let people find all your social accounts in one place",
      },
      { property: "og:title", content: "Tinki — All Your Socials. One Link" },
      {
        property: "og:description",
        content: "One link and one QR code for every social account you have",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cairo:wght@500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap",
      },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Plus+Jakarta+Sans:wght@400..700&family=Space+Grotesk:wght@300..700&family=DM+Sans:ital,opsz,wght@0,9..40,300..700;1,9..40,300..700&family=Playfair+Display:ital,wght@0,400..700;1,400..700&family=JetBrains+Mono:ital,wght@0,300..700;1,300..700&family=Oswald:wght@300..700&display=swap",
      },
      { rel: "preconnect", href: "https://apis.google.com" },
      { rel: "preconnect", href: "https://tactical-polymer-97cdj.firebaseapp.com" },
      { rel: "preconnect", href: "https://identitytoolkit.googleapis.com" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: websiteThemeBootstrap }} />
        <HeadContent />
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
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <WebsiteAppearanceProvider>
            <Outlet />
            <Toaster />
          </WebsiteAppearanceProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
