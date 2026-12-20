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
});
