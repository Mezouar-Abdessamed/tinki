import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Eye,
  Link2,
  LogOut,
  Menu,
  Palette,
  QrCode,
  Settings,
  ShieldUser,
  UserCog,
} from "lucide-react";
import { Fragment, useEffect, useState } from "react";

import { ThemeToggle } from "@/components/ThemeToggle";
import { TinkiBrand } from "@/components/TinkiBrand";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/lib/i18n";

export const DASHBOARD_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/dashboard/informations", label: "Profile & Security", icon: ShieldUser },
  { to: "/dashboard/links", label: "My Links", icon: Link2 },
  { to: "/dashboard/customize", label: "Customize profile", icon: Palette },
  { to: "/dashboard/customize-qr-code", label: "Customize QR Code", icon: QrCode },
  { to: "/dashboard/profile", label: "Preview & Share", icon: Eye },
  { to: "/dashboard/settings", label: "Settings", icon: Settings },
  { to: "/dashboard/account", label: "Account & Deletion", icon: UserCog },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const items = DASHBOARD_NAV;

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item, index) => {
        const active = pathname === item.to;
        return (
          <Fragment key={item.to}>
            {(index === 3 || index === 5) && (
              <hr className="mx-2 my-1.5 border-foreground/10 dark:border-[rgba(80,160,255,0.16)]" />
            )}
            <Link
              to={item.to}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group/nav flex min-h-10 min-w-0 items-center gap-3 rounded-xl border px-3 py-2 text-sm transition-[background-color,border-color,color] duration-150 ${
                active
                  ? "border-white/85 bg-white/80 font-medium text-foreground shadow-xs dark:border-[rgba(100,195,255,0.28)] dark:bg-[rgba(80,160,255,0.14)] dark:text-white"
                  : "border-transparent text-foreground/75 hover:bg-white/55 hover:text-foreground dark:text-slate-100/80 dark:hover:bg-[rgba(80,160,255,0.1)] dark:hover:text-white"
              }`}
            >
              <item.icon
                className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover/nav:scale-110 ${
                  active ? "text-primary" : ""
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          </Fragment>
        );
      })}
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
      className="inline-flex min-h-10 items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <TinkiBrand size={size} />
    </Link>
  );
}

export function DashboardSidebar({ onLogout }: { onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const { lang } = useLanguage();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const updateScroll = () => setNavScrolled(window.scrollY > 16);
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, []);

  const glassIconButtonClass =
    "h-10 w-10 rounded-xl border border-white/55 bg-white/45 text-foreground transition-colors hover:bg-white/75 dark:border-[rgba(80,160,255,0.18)] dark:bg-white/[0.04] dark:text-slate-100 dark:hover:border-[rgba(100,195,255,0.3)] dark:hover:bg-[rgba(80,160,255,0.12)] sm:h-11 sm:w-11";

  return (
    <>
      {/* Desktop: persistent floating Telegram-glass sidebar */}
      <aside
        data-scrolled={navScrolled ? "true" : "false"}
        className="nav-telegram-glass hidden w-64 shrink-0 rounded-[26px] lg:sticky lg:top-4 lg:my-4 lg:ms-4 lg:flex lg:h-[calc(100vh-2rem)] lg:flex-col lg:justify-between lg:gap-4 lg:overflow-y-auto lg:px-4 lg:py-5 lg:[scrollbar-width:none] lg:[-ms-overflow-style:none] lg:[&::-webkit-scrollbar]:hidden"
      >
        <div className="space-y-5">
          <div className="px-2">
            <Brand size="md" />
          </div>
          <NavLinks />
        </div>
        <div className="space-y-1 border-t border-foreground/10 pt-4 dark:border-[rgba(80,160,255,0.16)]">
          <ThemeToggle
            showLabel
            className="text-foreground/75 hover:bg-white/55 hover:text-foreground dark:text-slate-100/80 dark:hover:bg-[rgba(80,160,255,0.1)] dark:hover:text-white"
          />
          <Button
            variant="ghost"
            size="sm"
            className="h-10 w-full justify-start rounded-xl text-foreground/75 hover:bg-white/55 hover:text-foreground dark:text-slate-100/80 dark:hover:bg-[rgba(80,160,255,0.1)] dark:hover:text-white"
            onClick={onLogout}
          >
            <LogOut className="me-2 h-4 w-4" />
            Log out
          </Button>
        </div>
      </aside>

      {/* Mobile: floating Telegram-glass navbar with scrollable drawer */}
      <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4 lg:hidden">
        <div
          data-scrolled={navScrolled ? "true" : "false"}
          className="nav-telegram-glass pointer-events-auto relative mx-auto grid h-14 w-full grid-cols-[auto_1fr_auto] items-center gap-2 rounded-[22px] px-3 sm:h-16 sm:gap-3 sm:rounded-[26px] sm:px-5"
        >
          <div className="justify-self-start">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={glassIconButtonClass}
                  aria-label="Open menu"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side={lang === "ar" ? "right" : "left"}
                className="flex w-[min(18rem,85vw)] flex-col overflow-y-auto border-white/60 bg-white/88 p-5 backdrop-blur-2xl dark:border-[rgba(80,160,255,0.18)] dark:bg-[rgba(8,20,43,0.92)]"
              >
                <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
                <div className="flex flex-1 flex-col justify-between gap-6">
                  <div className="space-y-6">
                    <div className="px-2">
                      <Brand size="md" onNavigate={() => setOpen(false)} />
                    </div>
                    <NavLinks onNavigate={() => setOpen(false)} />
                  </div>
                  <div className="space-y-1 border-t border-foreground/10 pt-4 dark:border-[rgba(80,160,255,0.16)]">
                    <ThemeToggle
                      showLabel
                      className="text-foreground/75 hover:bg-white/55 hover:text-foreground dark:text-slate-100/80 dark:hover:bg-[rgba(80,160,255,0.1)] dark:hover:text-white"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-10 w-full justify-start rounded-xl text-foreground/75 hover:bg-white/55 hover:text-foreground dark:text-slate-100/80 dark:hover:bg-[rgba(80,160,255,0.1)] dark:hover:text-white"
                      onClick={onLogout}
                    >
                      <LogOut className="me-2 h-4 w-4" />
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
          <div className="justify-self-end">
            <ThemeToggle className={glassIconButtonClass} />
          </div>
        </div>
      </header>
    </>
  );
}
