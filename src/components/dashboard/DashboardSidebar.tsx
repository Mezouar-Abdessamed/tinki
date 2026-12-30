import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Eye,
  Link2,
  LogOut,
  Menu,
  MessageSquareQuote,
  Palette,
  QrCode,
  Settings,
  ShieldUser,
  UserCog,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";

import { SlidingIndicator } from "@/components/SlidingIndicator";
import { NotificationCenter } from "@/components/dashboard/NotificationCenter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TinkiBrand } from "@/components/TinkiBrand";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAdminFeedbackBadge } from "@/lib/feedbacks";
import { useLanguage } from "@/lib/i18n";
import { formatUnreadBadgeCount } from "@/lib/notifications-logic";

const preloadedDashboardRoutes = new Set<string>();

const OVERVIEW_NAV = [{ to: "/dashboard", label: "Dashboard", icon: BarChart3 }] as const;

const PAGE_NAV = [
  { to: "/dashboard/links", label: "My Links", icon: Link2 },
  { to: "/dashboard/customize", label: "Customize profile", icon: Palette },
  { to: "/dashboard/customize-qr-code", label: "Customize QR Code", icon: QrCode },
  { to: "/dashboard/profile", label: "Preview & Share", icon: Eye },
] as const;

const ACCOUNT_NAV = [
  { to: "/dashboard/informations", label: "Profile & Security", icon: ShieldUser },
  { to: "/dashboard/settings", label: "Settings", icon: Settings },
  { to: "/dashboard/account", label: "Account & Deletion", icon: UserCog },
] as const;

const ADMIN_FEEDBACK_NAV = [
  { to: "/dashboard/feedbacks", label: "Feedbacks", icon: MessageSquareQuote },
] as const;

const USER_FEEDBACK_NAV = [
  { to: "/dashboard/feedback", label: "Feedback & Review", icon: MessageSquareQuote },
] as const;

export const DASHBOARD_NAV = [...OVERVIEW_NAV, ...PAGE_NAV, ...ACCOUNT_NAV] as const;

export function getDashboardNavGroups(isFeedbackAdmin = false) {
  return [
    OVERVIEW_NAV,
    PAGE_NAV,
    isFeedbackAdmin ? ADMIN_FEEDBACK_NAV : USER_FEEDBACK_NAV,
    ACCOUNT_NAV,
  ] as const;
}

function NavLinks({
  isFeedbackAdmin = false,
  newFeedbackCount = 0,
  onNavigate,
}: {
  isFeedbackAdmin?: boolean;
  newFeedbackCount?: number;
  onNavigate?: () => void;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const groups = getDashboardNavGroups(isFeedbackAdmin);
  const navRef = useRef<HTMLElement>(null);

  return (
    <nav
      ref={navRef}
      data-has-sliding-indicator="true"
      aria-label="Dashboard navigation"
      className="relative flex flex-col gap-1"
    >
      <SlidingIndicator containerRef={navRef} activeKey={pathname} variant="sidebar" />
      {groups.map((group, groupIndex) => (
        <Fragment key={group[0].to}>
          <div className={groupIndex > 0 ? "mt-3 flex flex-col gap-1" : "flex flex-col gap-1"}>
            {group.map((item) => {
              const active = pathname === item.to;
              const feedbackBadge =
                isFeedbackAdmin && item.to === "/dashboard/feedbacks"
                  ? formatUnreadBadgeCount(newFeedbackCount)
                  : "";
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  aria-label={feedbackBadge ? `${item.label} (${newFeedbackCount} new)` : undefined}
                  data-active={active ? "true" : "false"}
                  data-indicator-id={item.to}
                  data-tactile-press="true"
                  className={`sidebar-glass-item group/nav flex min-h-11 min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-sm lg:min-h-10 relative z-10 ${
                    active ? "font-medium" : ""
                  }`}
                >
                  <item.icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover/nav:scale-105 ${
                      active ? "text-primary" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {feedbackBadge ? (
                    <span
                      data-testid="sidebar-feedbacks-new-badge"
                      aria-hidden="true"
                      className={`flex h-5 min-w-5 shrink-0 select-none items-center justify-center whitespace-nowrap rounded-full bg-red-600 text-[11px] font-semibold leading-none tracking-tight text-white tabular-nums ${
                        feedbackBadge.length > 1 ? "px-2" : ""
                      }`}
                    >
                      {feedbackBadge}
                    </span>
                  ) : active ? (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                </Link>
              );
            })}
          </div>
        </Fragment>
      ))}
    </nav>
  );
}

function Brand({
  size = "md",
  onNavigate,
}: {
  size?: "sm" | "md" | "lg";
  onNavigate?: () => void;
}) {
  return (
    <Link
      to="/dashboard"
      onClick={onNavigate}
      className="inline-flex min-h-10 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <TinkiBrand size={size} />
    </Link>
  );
}

export function DashboardSidebar({
  onLogout,
  userId = "",
  isFeedbackAdmin = false,
}: {
  onLogout: () => void;
  userId?: string;
  isFeedbackAdmin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const { lang } = useLanguage();
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const newFeedbackCount = useAdminFeedbackBadge(userId, isFeedbackAdmin);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const navConnection = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (navConnection?.saveData) return;

    let cancelled = false;
    const groups = getDashboardNavGroups(isFeedbackAdmin);
    const pending: string[] = [];
    for (const group of groups) {
      for (const item of group) {
        if (item.to !== pathname && !preloadedDashboardRoutes.has(item.to)) {
          pending.push(item.to);
        }
      }
    }
    if (pending.length === 0) return;

    const preloadAll = () => {
      void (async () => {
        for (const to of pending) {
          if (cancelled || preloadedDashboardRoutes.has(to)) continue;
          preloadedDashboardRoutes.add(to);
          try {
            await router.preloadRoute({ to });
          } catch {
            preloadedDashboardRoutes.delete(to);
          }
        }
      })();
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(preloadAll, { timeout: 2000 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(preloadAll, 800);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // Warm each uncached sidebar route chunk once per session; hover/focus handles the rest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, isFeedbackAdmin]);

  useEffect(() => {
    const updateScroll = () => setNavScrolled(window.scrollY > 16);
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, []);

  const glassIconButtonClass = "sidebar-glass-icon-btn h-11 w-11 rounded-lg";
  const utilityActionClass =
    "sidebar-glass-action h-11 w-full justify-start gap-3 rounded-lg px-3 text-sm font-normal lg:h-10";

  return (
    <>
      {/* Desktop: persistent floating frosted-glass sidebar */}
      <aside
        data-scrolled={navScrolled ? "true" : "false"}
        className="sidebar-glass hidden w-64 shrink-0 rounded-[24px] lg:sticky lg:top-4 lg:my-4 lg:ms-4 lg:flex lg:h-[calc(100dvh-2rem)] lg:flex-col lg:justify-between lg:gap-4 lg:overflow-y-auto lg:px-4 lg:py-4 lg:[scrollbar-width:none] lg:[-ms-overflow-style:none] lg:[&::-webkit-scrollbar]:hidden"
      >
        <div className="space-y-4">
          <div className="px-2 pt-1">
            <Brand size="md" />
          </div>
          <NavLinks isFeedbackAdmin={isFeedbackAdmin} newFeedbackCount={newFeedbackCount} />
        </div>
        <div className="space-y-1 rounded-xl bg-foreground/[0.035] p-1 dark:bg-white/[0.04]">
          <ThemeToggle showLabel className={utilityActionClass} />
          <Button variant="ghost" size="sm" className={utilityActionClass} onClick={onLogout}>
            <LogOut className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
            Log out
          </Button>
        </div>
      </aside>

      {/* Mobile: floating frosted-glass top bar with slide-out drawer */}
      <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4 lg:hidden">
        <div
          data-scrolled={navScrolled ? "true" : "false"}
          className="sidebar-glass pointer-events-auto relative mx-auto grid h-14 w-full grid-cols-[auto_1fr_auto] items-center gap-2 rounded-[20px] px-3 sm:h-16 sm:gap-3 sm:rounded-[24px] sm:px-4"
        >
          <div className="justify-self-start">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={`relative ${glassIconButtonClass}`}
                  aria-label={
                    newFeedbackCount > 0
                      ? `Open menu (${newFeedbackCount} new feedbacks)`
                      : "Open menu"
                  }
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                  {newFeedbackCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-red-600 ring-2 ring-background"
                    />
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent
                side={lang === "ar" ? "right" : "left"}
                overlayClassName="bg-slate-950/24 backdrop-blur-[6px] dark:bg-slate-950/60"
                closeClassName="sidebar-glass-icon-btn end-4 top-4 flex h-10 w-10 items-center justify-center rounded-lg opacity-100 data-[state=open]:bg-transparent"
                className="sidebar-glass-drawer flex w-[min(18.5rem,86vw)] flex-col overflow-y-auto p-4 sm:p-5"
              >
                <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
                <div className="flex flex-1 flex-col justify-between gap-6">
                  <div className="space-y-5">
                    <div className="px-2 pe-12 pt-1">
                      <Brand size="md" onNavigate={() => setOpen(false)} />
                    </div>
                    <NavLinks
                      isFeedbackAdmin={isFeedbackAdmin}
                      newFeedbackCount={newFeedbackCount}
                      onNavigate={() => setOpen(false)}
                    />
                  </div>
                  <div className="space-y-1 rounded-xl bg-foreground/[0.035] p-1 dark:bg-white/[0.04]">
                    <ThemeToggle showLabel className={utilityActionClass} />
                    <Button
                      variant="ghost"
                      size="sm"
                      className={utilityActionClass}
                      onClick={onLogout}
                    >
                      <LogOut className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                      Log out
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
          <div className="justify-self-center">
            <Brand size="sm" />
          </div>
          <div className="flex items-center gap-2 justify-self-end">
            <NotificationCenter className={glassIconButtonClass} />
            <ThemeToggle className={glassIconButtonClass} />
          </div>
        </div>
      </header>
    </>
  );
}
