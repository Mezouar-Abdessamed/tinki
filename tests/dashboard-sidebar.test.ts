import fs from "node:fs";
import path from "node:path";

import { Eye, ShieldCheck, UserRound } from "lucide-react";
import { describe, expect, it } from "vitest";

import { DASHBOARD_NAV, getDashboardNavGroups } from "@/components/dashboard/DashboardSidebar";

describe("DashboardSidebar navigation and desktop scrollbar", () => {
  it("groups sidebar links logically with Edit Profile, Preview & Share, and Account & Security for both roles", () => {
    expect(DASHBOARD_NAV.map((item) => item.to)).toEqual([
      "/dashboard",
      "/dashboard/links",
      "/dashboard/customize",
      "/dashboard/customize-qr-code",
      "/dashboard/profile",
      "/dashboard/informations",
      "/dashboard/settings",
      "/dashboard/account",
    ]);

    expect(DASHBOARD_NAV[4]).toMatchObject({
      to: "/dashboard/profile",
      label: "Preview & Share",
      icon: Eye,
    });
    expect(DASHBOARD_NAV[5]).toMatchObject({
      to: "/dashboard/informations",
      label: "Edit Profile",
      icon: UserRound,
    });
    expect(DASHBOARD_NAV[7]).toMatchObject({
      to: "/dashboard/account",
      label: "Account & Security",
      icon: ShieldCheck,
    });

    const userGroups = getDashboardNavGroups(false);
    expect(userGroups.map((group) => group.map((item) => item.to))).toEqual([
      ["/dashboard"],
      [
        "/dashboard/links",
        "/dashboard/customize",
        "/dashboard/customize-qr-code",
        "/dashboard/profile",
      ],
      ["/dashboard/informations", "/dashboard/settings", "/dashboard/account"],
      ["/dashboard/feedback"],
    ]);

    const adminGroups = getDashboardNavGroups(true);
    expect(adminGroups.map((group) => group.map((item) => item.to))).toEqual([
      ["/dashboard"],
      [
        "/dashboard/links",
        "/dashboard/customize",
        "/dashboard/customize-qr-code",
        "/dashboard/profile",
      ],
      ["/dashboard/informations", "/dashboard/settings", "/dashboard/account"],
      ["/dashboard/feedbacks"],
    ]);
  });

  it("hides the scrollbar on the desktop sidebar container", () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/dashboard/DashboardSidebar.tsx"),
      "utf8",
    );

    expect(source).toContain("lg:[scrollbar-width:none]");
    expect(source).toContain("lg:[-ms-overflow-style:none]");
    expect(source).toContain("lg:[&::-webkit-scrollbar]:hidden");
  });

  it("applies dedicated light and dark glassmorphism materials with fallback and reduced-motion rules", () => {
    const sidebarSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/dashboard/DashboardSidebar.tsx"),
      "utf8",
    );
    const stylesSource = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(sidebarSource).toContain("sidebar-glass");
    expect(sidebarSource).toContain("sidebar-glass-drawer");
    expect(sidebarSource).toContain("sidebar-glass-item");
    expect(sidebarSource).toContain('side={lang === "ar" ? "right" : "left"}');
    expect(sidebarSource).toContain("min-h-11");
    expect(sidebarSource).toContain("h-11 w-11");

    expect(stylesSource).toContain(".sidebar-glass {");
    expect(stylesSource).toContain(".dark .sidebar-glass {");
    expect(stylesSource).toContain(".sidebar-glass-drawer {");
    expect(stylesSource).toContain(".dark .sidebar-glass-drawer {");
    expect(stylesSource).toContain("-webkit-backdrop-filter:");
    expect(stylesSource).toContain("backdrop-filter:");
    expect(stylesSource).toContain("@supports not");
    expect(stylesSource).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.sidebar-glass/,
    );
  });

  it("keeps sidebar navigation fast with cached auth, query caching, intent preloading, and shared keys", () => {
    const routerSource = fs.readFileSync(path.resolve(process.cwd(), "src/router.tsx"), "utf8");
    const dashboardSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/dashboard.tsx"),
      "utf8",
    );
    const dashboardIndexSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/dashboard.index.tsx"),
      "utf8",
    );
    const shareHookSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/hooks/use-profile-share-url.ts"),
      "utf8",
    );
    const sidebarSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/dashboard/DashboardSidebar.tsx"),
      "utf8",
    );

    expect(routerSource).toContain("staleTime:");
    expect(routerSource).toContain("refetchOnWindowFocus: false");
    expect(routerSource).toContain('defaultPreload: "intent"');

    expect(dashboardSource).toContain("cachedAuth");
    expect(dashboardSource).toContain("ensureDashboardAuth");

    expect(dashboardIndexSource).toContain('queryKey: ["social-link-settings", profileId]');
    expect(shareHookSource).toContain('queryKey: ["social-link-settings", profileId]');
    expect(sidebarSource).toContain("router.preloadRoute");
  });
});
