import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { ThemeToggle } from "@/components/ThemeToggle";
import { CopyrightYear, TinkiBrand, TinkiInlineText } from "@/components/TinkiBrand";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="auth-shell grid min-h-dvh text-foreground lg:grid-cols-12">
      {/* Desktop Left Studio Rail */}
      <aside className="auth-rail relative hidden flex-col justify-between overflow-hidden px-10 py-10 lg:col-span-5 lg:flex xl:px-14">
        <div
          className="bg-studio-grid pointer-events-none absolute inset-0 opacity-45"
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex min-h-11 items-center">
            <TinkiBrand size="lg" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="auth-layer-3 inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              <span>Back to home</span>
            </Link>
            <ThemeToggle className="auth-layer-3 bg-[var(--auth-layer-3)] dark:bg-[var(--auth-layer-3)]" />
          </div>
        </div>

        <div className="relative z-10 my-auto max-w-md space-y-4 py-12">
          <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground lg:text-4xl">
            Every link you share, in one place
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            One memorable address and scannable QR code so people find you, follow you, and reach
            out effortlessly.
          </p>
        </div>

        <p dir="ltr" className="relative z-10 w-fit text-xs text-muted-foreground">
          © <CopyrightYear /> <TinkiInlineText text="Tinki" />
        </p>
      </aside>

      {/* Primary Form Canvas */}
      <section className="flex flex-col justify-between px-4 py-6 sm:px-10 lg:col-span-7 lg:px-16 xl:px-24">
        <div className="flex items-center justify-between gap-4 lg:hidden">
          <Link to="/" className="inline-flex min-h-11 items-center">
            <TinkiBrand size="md" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="auth-layer-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              <span>Back to home</span>
            </Link>
            <ThemeToggle className="auth-layer-3 bg-[var(--auth-layer-3)] dark:bg-[var(--auth-layer-3)]" />
          </div>
        </div>

        <div className="auth-card mx-auto my-auto w-full max-w-[440px] p-5 sm:p-6">
          <header className="space-y-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
          </header>

          <div className="mt-8">{children}</div>

          {footer ? (
            <div className="mt-7 rounded-xl bg-[color-mix(in_oklab,var(--auth-layer-1)_52%,var(--auth-layer-2))] px-4 py-3 text-center text-sm text-muted-foreground">
              {footer}
            </div>
          ) : null}
        </div>

        <div className="hidden lg:block" />
      </section>
    </main>
  );
}
