import fs from "node:fs";
import path from "node:path";

import { Eye, ShieldUser } from "lucide-react";
import { describe, expect, it } from "vitest";

import { DASHBOARD_NAV } from "@/components/dashboard/DashboardSidebar";

describe("DashboardSidebar navigation and desktop scrollbar", () => {
  it("places Profile & Security and Preview & Share with descriptive labels and icons", () => {
    expect(DASHBOARD_NAV.map((item) => item.to)).toEqual([
      "/dashboard",
      "/dashboard/informations",
      "/dashboard/links",
      "/dashboard/customize",
      "/dashboard/customize-qr-code",
      "/dashboard/profile",
      "/dashboard/settings",
      "/dashboard/account",
    ]);

    expect(DASHBOARD_NAV[1]).toMatchObject({
      to: "/dashboard/informations",
      label: "Profile & Security",
      icon: ShieldUser,
    });
    expect(DASHBOARD_NAV[5]).toMatchObject({
      to: "/dashboard/profile",
      label: "Preview & Share",
      icon: Eye,
    });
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
});
