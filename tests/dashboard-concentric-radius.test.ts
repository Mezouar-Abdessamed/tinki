import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("dashboard concentric border radius system", () => {
  it("defines CSS tokens enforcing R_inner = max(8px, R_outer - padding)", () => {
    const css = readFileSync(resolve("src/styles.css"), "utf8");
    expect(css).toContain(".dash-card");
    expect(css).toContain("--dash-card-r: 1.75rem;");
    expect(css).toContain("--dash-card-p: 1.25rem;");
    expect(css).toContain("--dash-card-r: 2rem;");
    expect(css).toContain("--dash-card-p: 1.5rem;");
    expect(css).toContain(".dash-card-flush");
    expect(css).toContain("calc(var(--dash-card-r, 1.75rem) - var(--dash-card-p, 1.25rem))");
  });

  it("matches sidebar inner button radii concentrically to the floating glass container", () => {
    const sidebar = readFileSync(resolve("src/components/dashboard/DashboardSidebar.tsx"), "utf8");
    // Desktop: rounded-[24px] with lg:px-4 (16px) -> 8px inner (rounded-lg)
    expect(sidebar).toContain("rounded-[24px]");
    expect(sidebar).toContain("lg:px-4");
    // Mobile: rounded-[20px] with px-3 (12px) -> 8px inner (rounded-lg)
    expect(sidebar).toContain("rounded-[20px] px-3");
    expect(sidebar).toContain(
      'glassIconButtonClass = "sidebar-glass-icon-btn h-11 w-11 rounded-lg"',
    );
    expect(sidebar).toContain(
      "sidebar-glass-item group/nav flex min-h-11 min-w-0 items-center gap-3 rounded-lg",
    );
    expect(sidebar).toContain("sidebar-glass-action h-11 w-full justify-start gap-3 rounded-lg");
  });

  it("applies dash-card and dash-card-inner classes across dashboard cards", () => {
    const cardFiles = [
      "src/components/dashboard/AnalyticsMetricCard.tsx",
      "src/routes/dashboard.customize-qr-code.tsx",
      "src/routes/dashboard.feedbacks.tsx",
      "src/components/dashboard/SocialAnalyticsChart.tsx",
      "src/components/dashboard/CountriesAnalytics.tsx",
      "src/components/dashboard/ShareProfileCard.tsx",
      "src/components/dashboard/LinkPreviewCard.tsx",
      "src/components/dashboard/SocialLinksReadonly.tsx",
      "src/components/dashboard/QrCodeCard.tsx",
      "src/components/dashboard/AccountSecurity.tsx",
      "src/components/dashboard/ChangePasswordForm.tsx",
      "src/components/dashboard/DeleteAccountSection.tsx",
      "src/components/dashboard/ProfileDetailsForm.tsx",
      "src/components/dashboard/ProfileAppearanceEditor.tsx",
      "src/components/dashboard/ProfileIconPackPicker.tsx",
      "src/components/dashboard/FeedbackSettingsSection.tsx",
      "src/components/dashboard/AppRatingCard.tsx",
      "src/components/dashboard/ClaimUsernameForm.tsx",
    ];
    for (const file of cardFiles) {
      const src = readFileSync(resolve(file), "utf8");
      expect(src, `${file} should use dash-card or dash-card-flush`).toMatch(
        /dash-card(-flush)?\b/,
      );
    }

    const nestedFiles = [
      "src/routes/dashboard.customize-qr-code.tsx",
      "src/components/dashboard/SocialAnalyticsChart.tsx",
      "src/components/dashboard/CountriesAnalytics.tsx",
      "src/components/dashboard/ShareProfileCard.tsx",
      "src/components/dashboard/LinkPreviewCard.tsx",
      "src/components/dashboard/SocialLinksReadonly.tsx",
      "src/components/dashboard/AccountSecurity.tsx",
      "src/components/dashboard/ProfileIconPackPicker.tsx",
      "src/components/dashboard/FeedbackSettingsSection.tsx",
    ];
    for (const file of nestedFiles) {
      const src = readFileSync(resolve(file), "utf8");
      expect(src, `${file} should use dash-card-inner for nested surfaces`).toContain(
        "dash-card-inner",
      );
    }
  });

  it("enforces concentric radii across EditActionBar, analytics charts, and dashboard skeletons", () => {
    const editBar = readFileSync(resolve("src/components/dashboard/EditActionBar.tsx"), "utf8");
    // Standalone sticky container: 20px / 24px outer with p-3 / sm:p-4 -> 8px inner (rounded-lg)
    expect(editBar).toContain("rounded-[20px]");
    expect(editBar).toContain("sm:rounded-[24px]");
    expect(editBar).toContain("p-3");
    expect(editBar).toContain("sm:p-4");
    expect(editBar).toContain("rounded-lg");

    const socialChart = readFileSync(
      resolve("src/components/dashboard/SocialAnalyticsChart.tsx"),
      "utf8",
    );
    expect(socialChart).not.toContain("rounded-xl");
    expect(socialChart).toContain("rounded-lg px-3 py-2");
    expect(socialChart).toContain("place-items-center rounded-sm");
    expect(socialChart).toContain("overflow-hidden rounded-sm");
    expect(socialChart).toContain("rounded-none");

    const countriesChart = readFileSync(
      resolve("src/components/dashboard/CountriesAnalytics.tsx"),
      "utf8",
    );
    expect(countriesChart).toContain("dash-card-inner grid items-center gap-6 p-4");
    expect(countriesChart).toContain("rounded-sm px-2 py-2");
    expect(countriesChart).toContain("dash-card-inner dash-layer-3");

    const skeletons = readFileSync(resolve("src/components/PageSkeletons.tsx"), "utf8");
    expect(skeletons).toContain("rounded-[20px]");
    expect(skeletons).toContain("sm:rounded-[24px]");
    expect(skeletons).toContain("dash-card-inner dash-layer-3");
    expect(skeletons).toContain("rounded-t-xl");
  });
});
