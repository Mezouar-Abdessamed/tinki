import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Link2,
  LogOut,
  Menu,
  Palette,
  QrCode,
  Settings,
  ShieldCheck,
  UserCircle,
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
  { to: "/dashboard/profile", label: "My Profile", icon: UserCircle },
  { to: "/dashboard/links", label: "My Links", icon: Link2 },
  { to: "/dashboard/customize", label: "Customize profile", icon: Palette },
  { to: "/dashboard/customize-qr-code", label: "Customize QR Code", icon: QrCode },
  { to: "/dashboard/informations", label: "My Information & Security", icon: ShieldCheck },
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
            {(index === 3 || index === 5) && <hr className="mx-2 my-2 border-border" />}
            <Link
              to={item.to}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group/nav flex min-h-10 min-w-0 items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-[background-color,border-color,color,box-shadow] duration-150 ${
                active
                  ? "border-border bg-surface font-medium text-foreground shadow-2xs"
                  : "border-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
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
    <Link to="/dashboard" onClick={onNavigate} className="inline-flex min-h-10 items-center">
      <TinkiBrand size={size} />
    </Link>
  );
}

export function DashboardSidebar({ onLogout }: { onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const { lang } = useLanguage();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Desktop: persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-e border-border bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:gap-5 lg:overflow-y-auto lg:px-4 lg:py-6">
        <div className="space-y-6">
          <div className="px-2">
            <Brand size="md" />
          </div>
          <NavLinks />
        </div>
        <div className="space-y-1 border-t border-border pt-4">
          <ThemeToggle showLabel />
          <Button
            variant="ghost"
            size="sm"
            className="h-10 w-full justify-start text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
            onClick={onLogout}
          >
            <LogOut className="me-2 h-4 w-4" />
            Log out
          </Button>
        </div>
      </aside>

      {/* Mobile: top bar with a scrollable drawer */}
      <header className="nav-glass sticky top-0 z-30 flex h-14 items-center gap-3 px-4 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-10 w-10" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side={lang === "ar" ? "right" : "left"}
            className="flex w-[min(18rem,85vw)] flex-col overflow-y-auto bg-sidebar p-5"
          >
            <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
            <div className="flex flex-1 flex-col justify-between gap-6">
              <div className="space-y-6">
                <div className="px-2">
                  <Brand size="md" onNavigate={() => setOpen(false)} />
                </div>
                <NavLinks onNavigate={() => setOpen(false)} />
              </div>
              <div className="space-y-1 border-t border-border pt-4">
                <ThemeToggle showLabel />
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-full justify-start text-muted-foreground hover:text-foreground"
                  onClick={onLogout}
                >
                  <LogOut className="me-2 h-4 w-4" />
                  Log out
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
        <Brand size="sm" />
        <ThemeToggle className="ms-auto" />
      </header>
    </>
  );
}
