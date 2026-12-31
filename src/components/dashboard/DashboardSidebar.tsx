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
  ShieldCheck,
  UserRound,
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
  { to: "/dashboard/customize", label: "Appearance", icon: Palette },
  { to: "/dashboard/customize-qr-code", label: "QR Code", icon: QrCode },
  { to: "/dashboard/profile", label: "Preview & Share", icon: Eye },
] as const;

const ACCOUNT_NAV = [
  { to: "/dashboard/informations", label: "Edit Profile", icon: UserRound },
  { to: "/dashboard/settings", label: "Settings", icon: Settings },
  { to: "/dashboard/account", label: "Account & Security", icon: ShieldCheck },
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
    ACCOUNT_NAV,
    isFeedbackAdmin ? ADMIN_FEEDBACK_NAV : USER_FEEDBACK_NAV,
  ] as const;
}

function getDashboardNavSections(isFeedbackAdmin = false) {
  return [
    { key: "overview", label: "Overview", items: OVERVIEW_NAV },
    { key: "page", label: "Your Page", items: PAGE_NAV },
    { key: "account", label: "Account", items: ACCOUNT_NAV },
    {
      key: "feedback",
      label: "Feedback",
      items: isFeedbackAdmin ? ADMIN_FEEDBACK_NAV : USER_FEEDBACK_NAV,
    },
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
  const { t } = useLanguage();
  const sections = getDashboardNavSections(isFeedbackAdmin);
  const navRef = useRef<HTMLElement>(null);

  return (
    <nav
      ref={navRef}
      data-has-sliding-indicator="true"
      aria-label={t("Dashboard navigation")}
      className="relative flex flex-col"
    >
      <SlidingIndicator containerRef={navRef} activeKey={pathname} variant="sidebar" />
      {sections.map((section, groupIndex) => (
        <Fragment key={section.key}>
          <div
            role="group"
            aria-labelledby={`sidebar-section-${section.key}`}
            className={
              groupIndex > 0
                ? "mt-2 flex flex-col gap-1 border-t border-foreground/[0.07] pt-3 dark:border-white/[0.08]"
                : "flex flex-col gap-1"
            }
          >
            <p
              id={`sidebar-section-${section.key}`}
              className="select-none px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/75 rtl:normal-case rtl:tracking-normal"
            >
              {t(section.label)}
            </p>
            {section.items.map((item) => {
              const active = pathname === item.to;
              const translatedLabel = t(item.label);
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
                  aria-label={
                    feedbackBadge ? `${translatedLabel} (${newFeedbackCount} new)` : undefined
                  }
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
                  <span className="min-w-0 flex-1 truncate">{translatedLabel}</span>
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
      className="inline-flex h-10 shrink-0 items-center rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <TinkiBrand size={size} />
    </Link>
  );
}

function SidebarProfileAvatar({
  avatarUrl,
  displayName,
  username,
  onNavigate,
}: {
  avatarUrl?: string | null | undefined;
  displayName?: string | null | undefined;
  username?: string | null | undefined;
  onNavigate?: () => void;
}) {
  const { t } = useLanguage();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const cleanName = (displayName || username || "").trim();
  const initials = cleanName
    ? cleanName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("")
    : "";
  const label = cleanName ? `${cleanName} — ${t("Edit Profile")}` : t("Edit Profile");
  const showImage = Boolean(avatarUrl) && !imgError;

  return (
    <Link
      to="/dashboard/informations"
      onClick={onNavigate}
      aria-label={label}
      title={label}
      data-testid="sidebar-profile-avatar"
      className="group/avatar relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/14 text-primary ring-2 ring-background/90 shadow-xs transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:ring-primary/65 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-primary/20 dark:ring-white/15 dark:hover:ring-primary/75"
    >
      {showImage ? (
        <img
          src={avatarUrl!}
          alt={cleanName || t("Edit Profile")}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover/avatar:scale-105"
        />
      ) : initials ? (
        <span className="font-display text-xs font-semibold leading-none tracking-tight select-none">
          {initials}
        </span>
      ) : (
        <UserRound className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
    </Link>
  );
}

function SidebarIdentityHeader({
  avatarUrl,
  displayName,
  username,
  mobile = false,
  onNavigate,
}: {
  avatarUrl?: string | null | undefined;
  displayName?: string | null | undefined;
  username?: string | null | undefined;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div
      className={`flex items-center gap-3 border-b border-foreground/[0.08] pb-4 dark:border-white/[0.09] ${
        mobile ? "px-1 pe-12" : "px-2"
      }`}
    >
      <SidebarProfileAvatar
        avatarUrl={avatarUrl}
        displayName={displayName}
        username={username}
        onNavigate={onNavigate}
      />
      <span
        aria-hidden="true"
        className="h-5 w-px shrink-0 rounded-full bg-foreground/[0.1] dark:bg-white/[0.14]"
      />
      <Brand size="md" onNavigate={onNavigate} />
    </div>
  );
}

export function DashboardSidebar({
  onLogout,
  userId = "",
  isFeedbackAdmin = false,
  avatarUrl = null,
  displayName = null,
  username = null,
}: {
  onLogout: () => void;
  userId?: string;
  isFeedbackAdmin?: boolean;
  avatarUrl?: string | null;
  displayName?: string | null;
  username?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const { lang, t } = useLanguage();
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
        <div className="space-y-3">
          <SidebarIdentityHeader
            avatarUrl={avatarUrl}
            displayName={displayName}
            username={username}
          />
          <NavLinks isFeedbackAdmin={isFeedbackAdmin} newFeedbackCount={newFeedbackCount} />
        </div>
        <div className="space-y-1 rounded-xl bg-foreground/[0.035] p-1 dark:bg-white/[0.04]">
          <ThemeToggle showLabel className={utilityActionClass} />
          <Button variant="ghost" size="sm" className={utilityActionClass} onClick={onLogout}>
            <LogOut className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
            {t("Log out")}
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
                      ? `${t("Open menu")} (${newFeedbackCount} new feedbacks)`
                      : t("Open menu")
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
                <SheetTitle className="sr-only">{t("Dashboard menu")}</SheetTitle>
                <div className="flex flex-1 flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <SidebarIdentityHeader
                      avatarUrl={avatarUrl}
                      displayName={displayName}
                      username={username}
                      mobile
                      onNavigate={() => setOpen(false)}
                    />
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
                      {t("Log out")}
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
